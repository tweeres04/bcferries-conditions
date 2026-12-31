import { sql } from 'drizzle-orm'
import { isFalseFull } from '../falseFull'
import { getDb } from '../getDb'
import { todayInBc } from '../todayInBc'

type Args = { dow: number; route: string }

export function getDailySummary({ dow, route }: Args) {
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
),
dates AS (
	select date::date as date
	from generate_series(
		(select * from most_recent_weekday),
		${todayInBc} - interval '1 week' * 12,
		-interval '1 week'
	) as date
),
readings AS (
	SELECT
		entries.date,
		entries.time,
		entries.full and not ${isFalseFull} as is_full
	FROM
		dates d
	JOIN
		entries ON entries.date = d.date
	WHERE
		entries.route = ${route}
),
daily_status AS (
	SELECT
		date,
		time,
		bool_or(is_full) as was_full
	FROM
		readings
	GROUP BY
		date, time
)
SELECT
	ds.time,
	count(*) as total,
	count(case when ds.was_full then 1 end) as full_count
FROM
	daily_status ds
GROUP BY
	ds.time
ORDER BY
	ds.time`

	return db.execute<{ time: string; total: string; full_count: string }>(
		sqlQuery,
	)
}
