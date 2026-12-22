#!/usr/bin/env bash
# Self-test for scripts/secret-scan.sh:  bash scripts/secret-scan.test.sh
#
# Builds a throwaway repo, stages files with FAKE secrets (assembled from fragments at
# runtime so this file itself contains nothing secret-shaped), and checks the scanner
# blocks what it should and lets ordinary code through.

set -u
SCANNER="$(cd "$(dirname "$0")" && pwd)/secret-scan.sh"
WORK=$(mktemp -d 2>/dev/null || mktemp -d -t secretscantest)
trap 'rm -rf "$WORK"' EXIT
cd "$WORK" || exit 2
git init -q . && git config user.email test@test && git config user.name test && git config core.autocrlf false

pass=0; fail=0
check() { # check <block|allow> <description> <file> <content>
  local want=$1 desc=$2 file=$3 content=$4 got
  mkdir -p "$(dirname "$file")"
  printf '%s\n' "$content" > "$file"
  git add -f -- "$file"
  if bash "$SCANNER" --staged >/dev/null 2>&1; then got=allow; else got=block; fi
  git rm -q --cached -f -- "$file" >/dev/null; rm -f -- "$file"
  if [ "$got" = "$want" ]; then pass=$((pass + 1)); echo "ok    $want  $desc"
  else fail=$((fail + 1)); echo "FAIL  expected $want, got $got: $desc"; fi
}

hex32=0123456789abcdef0123456789abcdef
alnum=AbCdEfGhIjKlMnOpQrStUvWxYz012345

# ── must block ──
check block "Paystack secret key"        lib/pay.ts      "const k = '$(printf 'sk_%s_%s' live "$alnum")'"
check block "Paystack test secret key"   lib/pay.ts      "PAYSTACK=$(printf 'sk_%s_%s' test "$alnum")"
check block "Moodle wstoken in a URL"    docs/x.md       "curl 'https://lms.x.com/webservice/rest/server.php?wstoken=$hex32&wsfunction=a'"
check block "MOODLE_TOKEN in env file"   deploy/vars.txt "MOODLE_TOKEN=$hex32"
check block "Gmail app password"         notes.sh        "GMAIL_APP_PASSWORD=abcdefghijklmnop"
check block "quoted password w/ spaces"  notes.sh        "GMAIL_APP_PASSWORD=\"abcd efgh ijkl mnop\""
check block "password literal in code"   lib/db.ts       "const password = \"Sup3rS3cret!x\""
check block "JSON password field"        cfg.json        "{ \"password\": \"Sup3rS3cret!x\" }"
check block "private key"                id.txt          "$(printf -- '-----BEGIN %s PRIVATE KEY-----' RSA)"
check block "AWS access key id"          aws.ts          "const id = \"$(printf 'AK%s' IAZ7Q2W3E4R5T6Y7U8)\""
check block "GitHub token"               ci.yml          "token: $(printf 'gh%s_' p)${alnum}abcd"
check block "Sentry auth token"          ci.yml          "auth: $(printf 'sntry%s_' s)${alnum}${alnum}"
check block "JWT"                        a.ts            "const t = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r'"
check block "password inside a DB URL"   .github/env.yml "url: postgres://moodle:Xk92mPq1zz@10.0.0.5:5432/moodle"
check block ".env file (any content)"    frontend/.env.local "NEXT_PUBLIC_SITE=hello"
check block "Moodle .token file"         infra/moodle/.token "hello"
check block "PEM file"                   certs/server.pem "hello"
check block "local Claude settings"      .claude/settings.local.json "{}"
check block "database backup"            backup-2026-12-22.sql "select 1;"
check block "owner's private to-do list" OWNER_ACTIONS.md "1. push the branches"
check block "...in any letter case"      docs/owner_actions.md "1. push the branches"

# ── must allow ──
check allow ".env.example placeholders"  infra/.env.example "POSTGRES_PASSWORD=change_me_to_something_strong"
check allow "angle-bracket placeholder"  README.md       "MOODLE_TOKEN=<the long hex string the script printed>"
check allow "shell variable"             s.sh            "echo \"MOODLE_TOKEN=\${TOKEN}\""
check allow "env lookup in code"         lib/c.ts        "const MOODLE_TOKEN = process.env.MOODLE_TOKEN ?? ''"
check allow "password input JSX"         app/p.tsx       "<input type=\"password\" autoComplete=\"current-password\" />"
check allow "token passed as variable"   lib/f.ts        "url.searchParams.set('token', MOODLE_TOKEN)"
check allow "error message about pwd"    lib/r.ts        "return { error: 'Password must be 8-128 characters.' }"
check allow "inline allow pragma"        lib/demo.ts     "const k = '$(printf 'sk_%s_%s' test "$alnum")' // secret-scan:allow"
check allow "public key (pk_) is fine"   lib/pk.ts       "const pub = '$(printf 'pk_%s_%s' live "$alnum")'"
check allow "lockfile hashes"            package-lock.json "\"integrity\": \"sha512-$(printf '%s' "$alnum$alnum")\""

# ── .secretscanignore ──
printf '%s\n' '# docs that show fake keys' '^docs/fake-keys\.md$' > .secretscanignore
git add -f .secretscanignore
check allow "path listed in .secretscanignore" docs/fake-keys.md "PAYSTACK=$(printf 'sk_%s_%s' live "$alnum")"
git rm -q --cached -f .secretscanignore >/dev/null; rm -f .secretscanignore

# ── pre-push mode catches a --no-verify commit ──
echo base > base.txt; git add base.txt; git commit -q -m base
printf 'GMAIL_APP_PASSWORD=abcdefghijklmnop\n' > leaked.sh; git add leaked.sh; git commit -q --no-verify -m leak
if bash "$SCANNER" --push HEAD~1..HEAD >/dev/null 2>&1; then fail=$((fail + 1)); echo "FAIL  --push missed a committed secret"
else pass=$((pass + 1)); echo "ok    block  --push finds a secret committed with --no-verify"; fi
if bash "$SCANNER" --push -1 HEAD~1 >/dev/null 2>&1; then pass=$((pass + 1)); echo "ok    allow  --push passes a clean commit"
else fail=$((fail + 1)); echo "FAIL  --push blocked a clean commit"; fi

# ── --all mode audits tracked files ──
if bash "$SCANNER" --all >/dev/null 2>&1; then fail=$((fail + 1)); echo "FAIL  --all missed a tracked secret"
else pass=$((pass + 1)); echo "ok    block  --all finds a secret in tracked files"; fi

echo
echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
