#!/usr/bin/env bash
# Rotate the web-service token the Next.js frontend uses to call Moodle
# (the "Dashboard API" service token, i.e. MOODLE_TOKEN).
#
# Two steps, so the site never loses access mid-rotation:
#
#   bash ./rotate-token.sh               # 1. issue a NEW token; old ones keep working
#   (update MOODLE_TOKEN where the frontend runs, restart/redeploy, check the site)
#   bash ./rotate-token.sh --revoke-old  # 2. delete every Dashboard API token except
#                                        #    the one saved in .token by step 1
#
# Works for both the local stack and production (same container name). Run it on
# the machine where the Moodle container is running.

set -euo pipefail

CONTAINER="${MOODLE_CONTAINER:-ezay-moodle-app}"
SERVICE_SHORTNAME="dashboard_api"
TOKEN_USER="${MOODLE_TOKEN_USER:-admin}"
TOKEN_FILE="$(cd "$(dirname "$0")" && pwd)/.token"
MODE="${1:-new}"

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
  echo "ERROR: container '${CONTAINER}' is not running." >&2
  exit 1
fi

# Usernames are interpolated into PHP below — allow only safe characters.
if [[ ! "${TOKEN_USER}" =~ ^[A-Za-z0-9._@-]+$ ]]; then
  echo "ERROR: MOODLE_TOKEN_USER contains unexpected characters." >&2
  exit 1
fi

case "${MODE}" in
  new)
    OUTPUT=$(docker exec -u daemon -i "${CONTAINER}" php -d log_errors=0 <<PHP
<?php
define('CLI_SCRIPT', true);
require('/opt/bitnami/moodle/config.php');
require_once(\$CFG->dirroot . '/webservice/lib.php');
global \$DB;

\$service = \$DB->get_record('external_services', ['shortname' => '${SERVICE_SHORTNAME}'], '*', MUST_EXIST);
\$user = \$DB->get_record('user', ['username' => '${TOKEN_USER}', 'deleted' => 0], '*', MUST_EXIST);
// Extra arguments (validuntil, iprestriction, name) are ignored by older Moodle versions.
\$token = \core_external\util::generate_token(
    EXTERNAL_TOKEN_PERMANENT,
    \$service,
    \$user->id,
    context_system::instance(),
    0,
    '',
    'KodeClass frontend ' . date('Y-m-d')
);
echo "TOKEN={\$token}\n";
PHP
)
    TOKEN=$(echo "${OUTPUT}" | grep -oE 'TOKEN=[a-f0-9]+' | head -1 | cut -d= -f2)
    if [[ -z "${TOKEN}" ]]; then
      echo "ERROR: failed to generate a token. Moodle said:" >&2
      echo "${OUTPUT}" >&2
      exit 1
    fi
    echo "${TOKEN}" > "${TOKEN_FILE}"
    chmod 600 "${TOKEN_FILE}"
    cat <<EOF

New token issued and saved to ${TOKEN_FILE}:

  MOODLE_TOKEN=${TOKEN}

Old tokens still work. Next:
  1. Set MOODLE_TOKEN to the value above where the frontend runs
     (frontend/.env.local locally, or Vercel → Settings → Environment Variables),
     then restart 'npm run dev' or redeploy.
  2. Check the catalog loads and you can sign in.
  3. Run:  bash ./rotate-token.sh --revoke-old
EOF
    ;;

  --revoke-old)
    if [[ ! -f "${TOKEN_FILE}" ]]; then
      echo "ERROR: ${TOKEN_FILE} not found. Run 'bash ./rotate-token.sh' first." >&2
      exit 1
    fi
    KEEP=$(tr -d '[:space:]' < "${TOKEN_FILE}")
    if [[ ! "${KEEP}" =~ ^[a-f0-9]{32,}$ ]]; then
      echo "ERROR: ${TOKEN_FILE} does not contain a valid token." >&2
      exit 1
    fi
    OUTPUT=$(docker exec -u daemon -i "${CONTAINER}" php -d log_errors=0 <<PHP
<?php
define('CLI_SCRIPT', true);
require('/opt/bitnami/moodle/config.php');
global \$DB;

\$service = \$DB->get_record('external_services', ['shortname' => '${SERVICE_SHORTNAME}'], '*', MUST_EXIST);
\$keep = '${KEEP}';
if (!\$DB->record_exists('external_tokens', ['token' => \$keep, 'externalserviceid' => \$service->id])) {
    echo "KEEP_NOT_FOUND\n";
    exit(1);
}
\$where = 'externalserviceid = ? AND token <> ?';
\$params = [\$service->id, \$keep];
\$count = \$DB->count_records_select('external_tokens', \$where, \$params);
\$DB->delete_records_select('external_tokens', \$where, \$params);
echo "REVOKED={\$count}\n";
PHP
) || {
      echo "ERROR: revoke failed — the token in .token is not a Dashboard API token on this Moodle." >&2
      echo "${OUTPUT:-}" >&2
      exit 1
    }
    COUNT=$(echo "${OUTPUT}" | grep -oE 'REVOKED=[0-9]+' | cut -d= -f2)
    echo "Revoked ${COUNT:-0} old Dashboard API token(s). Only the one in .token remains."
    ;;

  *)
    echo "Usage: bash ./rotate-token.sh [--revoke-old]" >&2
    exit 1
    ;;
esac
