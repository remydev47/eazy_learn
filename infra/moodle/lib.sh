# Shared by the infra/moodle scripts (source it, don't run it): runs PHP against
# Moodle inside its container.
#
#   MOODLE_CONTAINER   container name (default ezay-moodle-app)
#   MOODLE_ROOT        Moodle's code inside it (default /opt/bitnami/moodle, the
#                      Bitnami image; the Moodle 5.3 image will put it elsewhere)
#   MOODLE_USER        user that owns those files (default daemon, as in Bitnami)
#
#   moodle_php [php options] <<'PHP' ... PHP   runs a PHP script (on stdin) against Moodle
#   moodle_cli admin/cli/cfg.php --name=x --set=1   runs one of Moodle's CLI scripts
#
# Scripts piped to moodle_php find Moodle through the MOODLE_ROOT environment variable:
#   require(getenv('MOODLE_ROOT') . '/config.php');

MOODLE_CONTAINER="${MOODLE_CONTAINER:-ezay-moodle-app}"
MOODLE_ROOT="${MOODLE_ROOT:-/opt/bitnami/moodle}"
MOODLE_USER="${MOODLE_USER:-daemon}"

# Run as the user that owns Moodle's files, so anything Moodle writes stays readable to it.
moodle_php() { docker exec -u "$MOODLE_USER" -e MOODLE_ROOT="$MOODLE_ROOT" -i "$MOODLE_CONTAINER" php "$@"; }
moodle_cli() { local script=$1; shift; docker exec -u "$MOODLE_USER" -e MOODLE_ROOT="$MOODLE_ROOT" "$MOODLE_CONTAINER" php "$MOODLE_ROOT/$script" "$@"; }

moodle_require_running() {
  if ! docker ps --format '{{.Names}}' | grep -q "^${MOODLE_CONTAINER}$"; then
    echo "ERROR: container '${MOODLE_CONTAINER}' is not running." >&2
    echo "Start the stack first:  cd infra/moodle && docker compose up -d" >&2
    exit 1
  fi
}
