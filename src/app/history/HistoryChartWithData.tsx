import { and, eq, getTableColumns, inArray } from 'drizzle-orm'
import { entries } from '@/schema'
import { isFalseFull } from '../falseFull'
import { getDb } from '../getDb'
import Chart from '../Chart'

type Props = {
	date: string
	route: string
	sailings?: string[]
}

export default async function HistoryChartWithData({
	date,
	route,
	sailings,
}: Props) {
	const db = getDb()

	const readings = await db
		.select({ ...getTableColumns(entries), isFalseFull })
		.from(entries)
		.where(
			and(
				eq(entries.date, date),
				eq(entries.route, route),
				sailings ? inArray(entries.time, sailings) : undefined,
			),
		)
		.orderBy(entries.timestamp)
	const results = readings.filter((r) => !r.isFalseFull)

	if (results.length === 0) {
		return (
			<div className="rounded-md border border-gray-200 bg-gray-50 p-6 text-center text-gray-600">
				No data for this route on this date. Try an earlier date.
			</div>
		)
	}

	return <Chart entries={results} />
}
