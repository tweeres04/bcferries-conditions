import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { entries } from '@/schema'
import { getDb } from '../getDb'

type Args = { route: string; sailing: string; dates: string[] }

/**
 * How much space a sailing had left through the day, on each of the given dates.
 * Minutes are since midnight in BC, rounded down to the 15 minutes between
 * readings so that dates line up with each other.
 */
export function getSailingReadings({ route, sailing, dates }: Args) {
	const db = getDb()

	const minute = sql<number>`floor(extract(epoch from ${entries.timestamp} at time zone 'Z' at time zone 'America/Vancouver' - ${entries.date}) / 60 / 15) * 15`

	return db
		.select({
			date: entries.date,
			minute: minute.mapWith(Number),
			percent: sql<number>`${entries.overallPercent}`.mapWith(Number),
		})
		.from(entries)
		.where(
			and(
				eq(entries.route, route),
				eq(entries.time, sailing),
				inArray(entries.date, dates),
				isNotNull(entries.overallPercent),
				// Some routes also have readings from the day before
				sql`${minute} >= 0`,
			),
		)
		.orderBy(entries.timestamp)
}
