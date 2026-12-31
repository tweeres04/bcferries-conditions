#!/bin/sh
# Restores the newest backup into a temporary database and checks that it holds
# the same readings as the live one. Emails ALERT_EMAIL if it doesn't.
#
# To test a copy, like one from Google Drive, pass the file:
#   restore-test.sh /backups/copy.dump
set -u

export PGHOST="${PGHOST:-db}"
temp_db=bcferries_restore_test

fail() {
	echo "Backup test failed: $1" >&2
	curl -fsS -o /dev/null https://api.resend.com/emails \
		-H "Authorization: Bearer $RESEND_API_KEY" \
		-H 'Content-Type: application/json' \
		-d "{
			\"from\": \"Ferry backup alerts <onboarding@resend.dev>\",
			\"to\": \"$ALERT_EMAIL\",
			\"subject\": \"Ferry backup problem\",
			\"text\": \"$1. See the cron container's log for details.\"
		}"
	exit 1
}

query() { psql -X -qtA -v ON_ERROR_STOP=1 -d "$1" -c "$2"; }
drop_temp_db() { query "$PGDATABASE" "drop database if exists $temp_db"; }

if [ $# -gt 0 ]; then
	dump="$1"
else
	dump=$(ls -t /backups/*.dump | head -1)
	[ -n "$(find "$dump" -mmin -1560)" ] || fail 'There is no backup from the last 26 hours'
fi
name=$(basename "$dump")

trap drop_temp_db EXIT
drop_temp_db && query "$PGDATABASE" "create database $temp_db" ||
	fail 'Could not create a database to test the backup in'
pg_restore --no-owner --no-acl --exit-on-error -d "$temp_db" "$dump" ||
	fail "$name could not be restored"

# Skips the last few minutes, because a scrape can be saving while the backup runs
newest=$(query "$temp_db" "select max(timestamp) - interval '5 minutes' from entries")
[ -n "$newest" ] || fail "$name has no readings in it"

readings="select count(*), sum(hashtext(entries::text)) from entries where timestamp <= '$newest'"
restored=$(query "$temp_db" "$readings") || fail "Could not read the readings in $name"
live=$(query "$PGDATABASE" "$readings") || fail 'Could not read the live database'
[ "$restored" = "$live" ] ||
	fail "$name has ${restored%|*} readings up to $newest UTC, and they do not match the ${live%|*} in the live database"

echo "Backup test passed: all ${restored%|*} readings in $name match the live database"
