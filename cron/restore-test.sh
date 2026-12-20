#!/bin/sh
# Restores a pg_dump backup into a scratch database and checks it against the
# live database. Exits non-zero when the backup can't be restored or is missing
# data, and emails ALERT_EMAIL through Resend when RESEND_API_KEY and
# ALERT_EMAIL are both set.
#
#   restore-test.sh /backups/bcferries_20261220.dump
#
# The live database comes from the usual PGHOST/PGPORT/PGUSER/PGPASSWORD/
# PGDATABASE variables. The scratch database is created on RESTORE_PGHOST
# (default: the same server) and dropped afterwards. Point RESTORE_PGHOST at
# another server to test on a clean machine.
set -eu

DUMP="${1:?usage: restore-test.sh <dump-file>}"
SCRATCH="${RESTORE_DB:-bcferries_restore_test}"
RHOST="${RESTORE_PGHOST:-$PGHOST}"
RPORT="${RESTORE_PGPORT:-${PGPORT:-5432}}"
MAX_AGE_HOURS="${RESTORE_MAX_AGE_HOURS:-26}"

fail() {
	echo "RESTORE TEST FAILED: $1" >&2
	if [ -n "${RESEND_API_KEY:-}" ] && [ -n "${ALERT_EMAIL:-}" ]; then
		body=$(printf '%s' "Restore test of $(basename "$DUMP") failed: $1" | sed 's/\\/\\\\/g; s/"/\\"/g')
		curl -fsS -X POST https://api.resend.com/emails \
			-H "Authorization: Bearer $RESEND_API_KEY" \
			-H 'Content-Type: application/json' \
			-d "{\"from\":\"BC Ferries Conditions alerts <onboarding@resend.dev>\",\"to\":\"$ALERT_EMAIL\",\"subject\":\"Backup restore test failed\",\"text\":\"$body\"}" \
			>/dev/null || echo "Could not send alert email" >&2
	fi
	exit 1
}

[ -s "$DUMP" ] || fail "dump file is missing or empty"

rpsql() { psql -h "$RHOST" -p "$RPORT" -X -v ON_ERROR_STOP=1 -qtA "$@"; }
cleanup() { rpsql -d postgres -c "DROP DATABASE IF EXISTS \"$SCRATCH\"" >/dev/null 2>&1 || true; }
trap cleanup EXIT

cleanup
rpsql -d postgres -c "CREATE DATABASE \"$SCRATCH\"" >/dev/null || fail "could not create scratch database"
pg_restore -h "$RHOST" -p "$RPORT" -d "$SCRATCH" --no-owner --no-acl --exit-on-error "$DUMP" \
	|| fail "pg_restore exited with an error"

restored=$(rpsql -d "$SCRATCH" -c "SELECT count(*) FROM entries") || fail "restored database has no entries table"
[ "$restored" -gt 0 ] || fail "restored entries table is empty"
last=$(rpsql -d "$SCRATCH" -c "SELECT max(timestamp) FROM entries")
age_ok=$(rpsql -d "$SCRATCH" -c "SELECT max(timestamp) > (now() at time zone 'UTC') - interval '$MAX_AGE_HOURS hours' FROM entries")
routes=$(rpsql -d "$SCRATCH" -c "SELECT route || ':' || count(*) FROM entries GROUP BY route ORDER BY route" | tr '\n' ' ')
echo "Restored $restored rows, newest $last UTC. Per route: $routes"
[ "$age_ok" = "t" ] || fail "newest row ($last UTC) is older than $MAX_AGE_HOURS hours"

# Every live row up to the backup's newest timestamp must be in the backup
live=$(psql -X -v ON_ERROR_STOP=1 -qtA -c "SELECT count(*) FROM entries WHERE timestamp <= '$last'") \
	|| fail "could not query the live database to compare"
[ "$live" = "$restored" ] || fail "backup has $restored rows up to $last UTC but the live database has $live"

echo "Restore test passed: $restored rows match the live database up to $last UTC"
