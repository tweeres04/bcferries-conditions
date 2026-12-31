import { groupBy } from 'lodash'
import { formatCalendarDate, getDayOfWeek } from '../calendarDate'
import { getHolidayForDate } from '../holidays'
import { getSailingReadings } from './getSailingReadings'
import SailingGraph from './SailingGraph'

const dayNames = [
	'Sundays',
	'Mondays',
	'Tuesdays',
	'Wednesdays',
	'Thursdays',
	'Fridays',
	'Saturdays',
]

type Props = {
	route: string
	sailing: string
	dates: string[]
	/** Set when the visitor picked today, to add today's line */
	today?: string
}

export default async function SailingGraphWithData({
	route,
	sailing,
	dates,
	today,
}: Props) {
	const readings = await getSailingReadings({
		route,
		sailing,
		dates: today ? [...dates, today] : dates,
	})
	const readingsByDate = groupBy(readings, 'date')
	const getReadings = (date: string) =>
		(readingsByDate[date] ?? []).map(({ minute, percent }) => ({
			minute,
			percent,
		}))

	const lines = dates.map((date) => ({
		label: formatCalendarDate(date),
		isLongWeekend: !!getHolidayForDate(date),
		readings: getReadings(date),
	}))

	return (
		<SailingGraph
			sailing={sailing}
			dayName={dayNames[getDayOfWeek(dates[0])]}
			lines={lines}
			today={today ? getReadings(today) : undefined}
		/>
	)
}
