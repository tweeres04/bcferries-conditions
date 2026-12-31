import { sql } from 'drizzle-orm'
import { isFalseFull } from '../falseFull'
import { getDb } from '../getDb'
import { todayInBc } from '../todayInBc'

type Args = { dow: number; route: string; sailing: string }

export function getEntriesForDow({ dow, route, sailing }: Args) {
	const db = getDb()

	const sqlQuery = sql`WITH most_recent_weekday AS (
	select days
	from generate_series(
		${todayInBc} - interval '1 day',
		${todayInBc} - interval '1 day' - interval '1 week',
		- interval '1 day'
	) days
	where extract(dow from days) = ${dow}
	limit 1
)
	
SELECT
	date."date" date, -- date-fns interprets this properly as local time
	(
		select
			min(timestamp) at time zone 'Z' at time zone 'America/Vancouver' -- these are moments in time and we need to tell js/node that it's local time
		from
			(
				select
					timestamp,
					"full" and not ${isFalseFull} as is_full
				from
					entries
				where
					date = date.date
					and route = ${route}
					and time = ${sailing}
			) readings
		where
			is_full
	) as full, -- when it first filled up
	exists (
		select
			1
		from
			entries
		where
			date = date.date
			and route = ${route}
			and time = ${sailing}
			and overall_percent is not null
			and timestamp at time zone 'Z' at time zone 'America/Vancouver' >= date.date + ${sailing}::time - interval '1 hour'
	) as tracked -- we saw how full it was close to departure, so if it's not full above, it didn't fill up
FROM
	generate_series(
		(select * from most_recent_weekday),
		${todayInBc} - interval '1 week' * 6,
		-interval '1 week'
	) as "date"`

	return db.execute<{ date: string; full: string; tracked: boolean }>(sqlQuery)
}
