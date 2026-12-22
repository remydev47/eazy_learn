#!/usr/bin/env bash
# secret-scan.sh — keep passwords, keys, tokens and other secrets out of git.
#
#   bash scripts/secret-scan.sh              scan staged changes (the pre-commit hook)
#   bash scripts/secret-scan.sh --push ARGS  scan commits; ARGS go to `git log` (pre-push hook)
#   bash scripts/secret-scan.sh --all        scan every tracked file (one-off audit)
#
# Exit 0 = clean, 1 = possible secrets found, 2 = could not run.
#
# False positive? Put `secret-scan:allow` in a comment on that line, or add a path
# regex (ERE, one per line) to .secretscanignore at the repo root.
#
# No dependencies beyond git, bash, grep, sed and awk, so it behaves the same in
# Git Bash on Windows, macOS (bash 3.2, BSD tools) and Linux.

set -u
export LC_ALL=C

ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "secret-scan: not inside a git repository" >&2; exit 2; }
cd "$ROOT" || exit 2

TAB=$(printf '\t')
TMP=$(mktemp -d 2>/dev/null || mktemp -d -t secretscan) || exit 2
trap 'rm -rf "$TMP"' EXIT

g() { git -c core.quotePath=false "$@"; }

MODE=staged
case "${1:-}" in
  ""|--staged) MODE=staged ;;
  --push) MODE=push; shift ;;
  --all) MODE=all ;;
  -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
  *) echo "secret-scan: unknown option '$1' (try --help)" >&2; exit 2 ;;
esac

# ── Collect: changed paths, and added lines as "path<TAB>line<TAB>content" ──────

# Turn `git diff -U0` / `git log -p -U0` output into one row per ADDED line.
DIFF_TO_ROWS='
/^commit [0-9a-f]+$/ { commit = substr($2, 1, 8); next }
/^diff --git / { inheader = 1; next }
inheader && /^\+\+\+ / {
  p = substr($0, 5)
  if (p == "/dev/null") path = ""; else { sub(/^b\//, "", p); path = p }
  next
}
inheader && /^--- / { next }
/^@@ / {
  inheader = 0
  s = $0; sub(/^@@ -[0-9,]+ \+/, "", s); sub(/[ ,].*$/, "", s); ln = s + 0
  next
}
inheader { next }
/^\+/ {
  if (path != "") {
    label = path; if (commit != "") label = path "@" commit
    printf "%s\t%d\t%s\n", label, ln, substr($0, 2)
  }
  ln++; next
}
'

case $MODE in
  staged)
    g diff --cached --name-only --diff-filter=ACMR > "$TMP/paths" || exit 2
    g diff --cached -U0 --no-color --no-ext-diff --diff-filter=ACMR > "$TMP/raw" || exit 2
    awk "$DIFF_TO_ROWS" "$TMP/raw" > "$TMP/rows"
    ;;
  push)
    [ $# -gt 0 ] || { echo "secret-scan: --push needs git log arguments (e.g. A..B)" >&2; exit 2; }
    g log --name-only --format= --diff-filter=ACMR "$@" > "$TMP/paths.all" || { echo "secret-scan: git log $* failed" >&2; exit 2; }
    grep -v '^$' "$TMP/paths.all" | sort -u > "$TMP/paths"
    g log -p -U0 --no-color --no-ext-diff --format='commit %H' --diff-filter=ACMR "$@" > "$TMP/raw" || exit 2
    awk "$DIFF_TO_ROWS" "$TMP/raw" > "$TMP/rows"
    ;;
  all)
    g ls-files > "$TMP/paths" || exit 2
    # git grep -n prints path:line:content for every line of every text file.
    g grep -I -n -e '' -- . 2>/dev/null | awk '{
      i = index($0, ":"); p = substr($0, 1, i - 1); r = substr($0, i + 1)
      j = index(r, ":");  printf "%s\t%s\t%s\n", p, substr(r, 1, j - 1), substr(r, j + 1)
    }' > "$TMP/rows"
    ;;
esac

# ── Ignore lists ────────────────────────────────────────────────────────────────

# Lockfiles (integrity hashes, huge) and this scanner + its self-test (rule text).
IGNORE_RE='(^|/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml)$|^scripts/secret-scan(\.test)?\.sh$'
if [ -f .secretscanignore ]; then
  while IFS= read -r pat || [ -n "$pat" ]; do
    pat=${pat%$'\r'}
    case "$pat" in ''|'#'*) continue ;; esac
    IGNORE_RE="$IGNORE_RE|$pat"
  done < .secretscanignore
fi

grep -vE "$IGNORE_RE" "$TMP/paths" > "$TMP/paths.kept"
IGN="$IGNORE_RE" awk -F'\t' '{ p = $1; sub(/@[0-9a-f]+$/, "", p); if (p ~ ENVIRON["IGN"]) next; print }' "$TMP/rows" \
  | grep -v 'secret-scan:allow' > "$TMP/rows.kept"

: > "$TMP/found"

# ── 1. File types that hold secrets and should never be committed ──────────────

BLOCK_FILES='(^|/)\.env(\.[^/]*)?$|\.(pem|key|p12|pfx|jks|keystore|ppk|tfstate)$|(^|/)id_(rsa|dsa|ecdsa|ed25519)$|(^|/)\.token$|(^|/)\.claude/settings\.local\.json$|(^|/)(credentials|client_secret[^/]*|service[-_]account[^/]*)\.json$|(^|/)\.(netrc|pgpass|htpasswd|git-credentials)$|(^|/)backup-[^/]*\.sql$|\.(sql\.gz|dump)$|(^|/)moodledata-[^/]*\.(tgz|tar\.gz)$'
ALLOW_FILES='\.(example|sample|template|dist)$'

grep -E "$BLOCK_FILES" "$TMP/paths.kept" | grep -vE "$ALLOW_FILES" | while IFS= read -r f; do
  printf '  %s  [sensitive file — env file, key, token, credentials or backup]\n' "$f" >> "$TMP/found"
done

# Private notes that stay on the owner's machine (also gitignored). Matched without
# regard to case, because Windows and macOS file names aren't case-sensitive.
PRIVATE_FILES='(^|/)OWNER_ACTIONS\.md$'

grep -iE "$PRIVATE_FILES" "$TMP/paths.kept" | while IFS= read -r f; do
  printf '  %s  [private notes — local only, never committed]\n' "$f" >> "$TMP/found"
done

# ── 2. Secrets inside added lines ───────────────────────────────────────────────
# Each rule: NAME|FLAGS|ERE.  Flags: i = case-insensitive,
# p = generic rule, so skip obvious placeholders (see PLACEHOLDER below).

NB='(^|[^A-Za-z0-9_])' # "not preceded by a word character"
RULES=(
  "private-key||-----BEGIN ([A-Z0-9]+ )*PRIVATE KEY( BLOCK)?-----"
  "aws-access-key||${NB}(AKIA|ASIA|ABIA|ACCA)[0-9A-Z]{16}([^0-9A-Za-z]|\$)"
  "aws-secret-key|ip|aws_?secret_?access_?key['\"]?[[:space:]]*[:=][[:space:]]*['\"]?[A-Za-z0-9/+=]{40}"
  "github-token||${NB}(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}"
  "paystack-stripe-secret-key||${NB}(sk|rk)_(live|test)_[0-9A-Za-z]{16,}"
  "slack-token||${NB}xox[abposr]-[0-9A-Za-z-]{10,}|hooks\.slack\.com/services/[A-Za-z0-9/]+"
  "google-api-key||${NB}AIza[0-9A-Za-z_-]{35}"
  "ai-api-key||${NB}sk-(ant-|proj-)?[A-Za-z0-9_-]{32,}"
  "npm-token||${NB}npm_[A-Za-z0-9]{36}|_authToken=[^\$[:space:]]{8,}"
  "sentry-token||${NB}sntry[su]_[A-Za-z0-9+/=_-]{30,}"
  "jwt||${NB}eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"
  "moodle-token||(wstoken|[?&]token)=[a-f0-9]{32}([^a-f0-9]|\$)"
  "credentials-in-url|p|[A-Za-z][A-Za-z0-9+.-]*://[^/[:space:]:@'\"]+:[^/[:space:]@'\"]{3,}@[A-Za-z0-9.-]+"
  "env-secret|p|${NB}[A-Z0-9_]*(PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)[A-Z0-9_]*[[:space:]]*=[[:space:]]*['\"]?[^[:space:]'\"#]{8,}"
  "env-secret-quoted|p|${NB}[A-Z0-9_]*(PASSWORD|PASSWD|SECRET)[A-Z0-9_]*[[:space:]]*=[[:space:]]*['\"][^'\"]{8,}['\"]"
  "secret-assignment|ip|(password|passwd|pwd|secret|token|api_?key|apikey|access_?key|private_?key|client_?secret|auth_?secret)['\"]?[[:space:]]*[:=][[:space:]]*['\"][^'\"[:space:]]{8,}['\"]"
)

# Values that are clearly not real secrets: <placeholders>, $VARS / ${VARS} / $(cmd),
# env lookups, "change_me", "your_key", "example", "…", "****", etc.
PLACEHOLDER='<[^>]+>|\$[({A-Za-z_]|change[_-]?me|your[_-]?[a-z]|example|sample|placeholder|dummy|redacted|xxxx|\*\*\*\*|\.\.\.|process\.env|import\.meta\.env|os\.environ|getenv|env\(|:password@|:pass@|:secret@|not[_-]?real|fake|generate[_-]'

for rule in "${RULES[@]}"; do
  name=${rule%%|*}; rest=${rule#*|}; flags=${rest%%|*}; pat=${rest#*|}
  opts=-E; case $flags in *i*) opts=-iE ;; esac
  # Match only in the content column. The tab before the content is left to the
  # rule's own "not preceded by a word character" prefix, so a secret at the very
  # start of a line still matches.
  full="^[^$TAB]*$TAB[0-9]+.*($pat)"
  case $flags in
    *p*) grep $opts -- "$full" "$TMP/rows.kept" | grep -viE -- "$PLACEHOLDER" ;;
    *)   grep $opts -- "$full" "$TMP/rows.kept" ;;
  esac | while IFS="$TAB" read -r path line content; do
    # Show where, not the secret itself: mask every run of 8+ token characters.
    preview=$(printf '%s' "$content" | cut -c1-120 | sed -E 's#([A-Za-z0-9_+/=.-]{4})[A-Za-z0-9_+/=.-]{4,}#\1****#g')
    printf '  %s:%s  [%s]  %s\n' "$path" "$line" "$name" "$preview" >> "$TMP/found"
  done
done

# ── Report ──────────────────────────────────────────────────────────────────────

[ -s "$TMP/found" ] || exit 0

case $MODE in
  staged) what="Commit blocked" ;;
  push)   what="Push blocked (these are in commits you're pushing)" ;;
  all)    what="Tracked files contain possible secrets" ;;
esac
{
  echo
  echo "secret-scan: $what — possible passwords, keys, tokens or private files:"
  echo
  sort -u "$TMP/found"
  echo
  echo "What to do:"
  echo "  - Move the value out of the code: frontend/.env.local (gitignored) locally,"
  echo "    Vercel environment variables or the server's .env in production."
  echo "  - Private notes (OWNER_ACTIONS.md): unstage with 'git rm --cached <file>';"
  echo "    the file stays on disk."
  [ "$MODE" = push ] && echo "  - Rewrite the commits that added it (git rebase -i / git commit --amend) before pushing."
  echo "  - If it was ever committed or pushed before, ROTATE it — deleting it from git doesn't un-leak it."
  echo "  - False positive? Add 'secret-scan:allow' in a comment on that line,"
  echo "    or a path regex to .secretscanignore."
  echo
} >&2
exit 1
