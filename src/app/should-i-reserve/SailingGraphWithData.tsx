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
}

export default async function SailingGraphWithData({
	route,
	sailing,
	dates,
}: Props) {
	const readings = await getSailingReadings({ route, sailing, dates })
	const readingsByDate = groupBy(readings, 'date')

	const lines = dates.map((date) => ({
		label: formatCalendarDate(date),
		isLongWeekend: !!getHolidayForDate(date),
		readings: (readingsByDate[date] ?? []).map(({ minute, percent }) => ({
			minute,
			percent,
		})),
	}))

	return (
		<SailingGraph
			sailing={sailing}
			dayName={dayNames[getDayOfWeek(dates[0])]}
			lines={lines}
		/>
	)
}
