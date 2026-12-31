import { and, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm'
import { entries } from '@/schema'
import { isFalseFull } from '../falseFull'
import { getDb } from '../getDb'

type Args = { route: string; sailing: string; dates: string[] }

/**
 * How much space a sailing had left through the day, on each of the given dates.
 * Minutes are since midnight in BC, rounded down to the 15 minutes between
 * readings so that dates line up with each other.
 */
export function getSailingReadings({ route, sailing, dates }: Args) {
	const db = getDb()

	const readings = db
		.select({
			date: entries.date,
			timestamp: entries.timestamp,
			minute:
				sql<number>`(floor(extract(epoch from ${entries.timestamp} at time zone 'Z' at time zone 'America/Vancouver' - ${entries.date}) / 60 / 15) * 15)::int`.as(
					'minute',
				),
			percent: sql<number>`${entries.overallPercent}::float`.as('percent'),
			isFalseFull: isFalseFull.as('is_false_full'),
		})
		.from(entries)
		.where(
			and(
				eq(entries.route, route),
				eq(entries.time, sailing),
				inArray(entries.date, dates),
				isNotNull(entries.overallPercent),
			),
		)
		.as('readings')

	return db
		.select({
			date: readings.date,
			minute: readings.minute,
			percent: readings.percent,
		})
		.from(readings)
		.where(
			and(
				// Some routes also have readings from the day before
				gte(readings.minute, 0),
				sql`${readings.isFalseFull} is not true`,
			),
		)
		.orderBy(readings.timestamp)
}
