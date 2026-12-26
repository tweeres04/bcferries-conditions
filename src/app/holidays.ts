import { differenceInCalendarDays, formatISO } from 'date-fns'
import { TZDate } from '@date-fns/tz'
import { getDayOfWeek } from './calendarDate'

export const holidays = [
	{
		date: '2025-12-25',
		name: 'Christmas Day',
		observedDate: '2025-12-25',
	},
	{
		date: '2026-01-01',
		name: 'New Year’s Day',
		observedDate: '2026-01-01',
	},
	{
		date: '2026-02-16',
		name: 'Family Day',
		observedDate: '2026-02-16',
	},
	{
		date: '2026-04-03',
		name: 'Good Friday',
		observedDate: '2026-04-03',
	},
	{
		date: '2026-05-18',
		name: 'Victoria Day',
		observedDate: '2026-05-18',
	},
	{
		date: '2026-07-01',
		name: 'Canada Day',
		observedDate: '2026-07-01',
	},
	{
		date: '2026-08-03',
		name: 'British Columbia Day',
		observedDate: '2026-08-03',
	},
	{
		date: '2026-09-07',
		name: 'Labour Day',
		observedDate: '2026-09-07',
	},
	{
		date: '2026-09-30',
		name: 'National Day for Truth and Reconciliation',
		observedDate: '2026-09-30',
	},
	{
		date: '2026-10-12',
		name: 'Thanksgiving',
		observedDate: '2026-10-12',
	},
	{
		date: '2026-11-11',
		name: 'Remembrance Day',
		observedDate: '2026-11-11',
	},
	{
		date: '2026-12-25',
		name: 'Christmas Day',
		observedDate: '2026-12-25',
	},
	{
		date: '2027-01-01',
		name: 'New Year’s Day',
		observedDate: '2027-01-01',
	},
	{
		date: '2027-02-15',
		name: 'Family Day',
		observedDate: '2027-02-15',
	},
	{
		date: '2027-03-26',
		name: 'Good Friday',
		observedDate: '2027-03-26',
	},
	{
		date: '2027-05-24',
		name: 'Victoria Day',
		observedDate: '2027-05-24',
	},
	{
		date: '2027-07-01',
		name: 'Canada Day',
		observedDate: '2027-07-01',
	},
	{
		date: '2027-08-02',
		name: 'British Columbia Day',
		observedDate: '2027-08-02',
	},
	{
		date: '2027-09-06',
		name: 'Labour Day',
		observedDate: '2027-09-06',
	},
	{
		date: '2027-09-30',
		name: 'National Day for Truth and Reconciliation',
		observedDate: '2027-09-30',
	},
	{
		date: '2027-10-11',
		name: 'Thanksgiving',
		observedDate: '2027-10-11',
	},
	{
		date: '2027-11-11',
		name: 'Remembrance Day',
		observedDate: '2027-11-11',
	},
	{
		date: '2027-12-25',
		name: 'Christmas Day',
		observedDate: '2027-12-25',
	},
	{
		date: '2028-01-01',
		name: 'New Year’s Day',
		observedDate: '2028-01-01',
	},
	{
		date: '2028-02-21',
		name: 'Family Day',
		observedDate: '2028-02-21',
	},
	{
		date: '2028-04-14',
		name: 'Good Friday',
		observedDate: '2028-04-14',
	},
	{
		date: '2028-05-22',
		name: 'Victoria Day',
		observedDate: '2028-05-22',
	},
	{
		date: '2028-07-01',
		name: 'Canada Day',
		observedDate: '2028-07-01',
	},
	{
		date: '2028-08-07',
		name: 'British Columbia Day',
		observedDate: '2028-08-07',
	},
	{
		date: '2028-09-04',
		name: 'Labour Day',
		observedDate: '2028-09-04',
	},
	{
		date: '2028-09-30',
		name: 'National Day for Truth and Reconciliation',
		observedDate: '2028-09-30',
	},
	{
		date: '2028-10-09',
		name: 'Thanksgiving',
		observedDate: '2028-10-09',
	},
	{
		date: '2028-11-11',
		name: 'Remembrance Day',
		observedDate: '2028-11-11',
	},
	{
		date: '2028-12-25',
		name: 'Christmas Day',
		observedDate: '2028-12-25',
	},
	{
		date: '2029-01-01',
		name: 'New Year’s Day',
		observedDate: '2029-01-01',
	},
	{
		date: '2029-02-19',
		name: 'Family Day',
		observedDate: '2029-02-19',
	},
	{
		date: '2029-03-30',
		name: 'Good Friday',
		observedDate: '2029-03-30',
	},
	{
		date: '2029-05-21',
		name: 'Victoria Day',
		observedDate: '2029-05-21',
	},
	{
		date: '2029-07-01',
		name: 'Canada Day',
		observedDate: '2029-07-01',
	},
	{
		date: '2029-08-06',
		name: 'British Columbia Day',
		observedDate: '2029-08-06',
	},
	{
		date: '2029-09-03',
		name: 'Labour Day',
		observedDate: '2029-09-03',
	},
	{
		date: '2029-09-30',
		name: 'National Day for Truth and Reconciliation',
		observedDate: '2029-09-30',
	},
	{
		date: '2029-10-08',
		name: 'Thanksgiving',
		observedDate: '2029-10-08',
	},
	{
		date: '2029-11-11',
		name: 'Remembrance Day',
		observedDate: '2029-11-11',
	},
	{
		date: '2029-12-25',
		name: 'Christmas Day',
		observedDate: '2029-12-25',
	},
	{
		date: '2030-01-01',
		name: 'New Year’s Day',
		observedDate: '2030-01-01',
	},
]

const ranges = {
	0: [-3, 2],
	1: [-4, 1],
	2: [-5, 0],
	3: [0, 0],
	4: [0, 5],
	5: [-1, 4],
	6: [-2, 3],
}

export function getHolidaySlug(name: string) {
	return name
		.toLowerCase()
		.replace(/[’']/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/(^-|-$)/g, '')
}

export function getUniqueHolidays() {
	const uniqueNames = Array.from(new Set(holidays.map((h) => h.name)))
	return uniqueNames.map((name) => ({
		name,
		slug: getHolidaySlug(name),
	}))
}

export function getHolidayBySlug(slug: string) {
	return getUniqueHolidays().find((h) => h.slug === slug)
}

export function getNextOccurrence(name: string) {
	const today = formatISO(TZDate.tz('America/Vancouver'), { representation: 'date' })
	const next = holidays
		.filter((h) => h.name === name)
		.find((h) => h.observedDate >= today)
	return next?.observedDate
}

/**
 * Returns the holiday a request should be treated as, or undefined if it shouldn't
 * be treated as a holiday page. A holiday slug only "sticks" when the effective date
 * actually falls within that holiday's window — otherwise (e.g. ?holiday=family-day&day=monday
 * where that Monday isn't Family Day) we drop the holiday so the canonical URL doesn't
 * funnel authority into a stale dated URL. With no date, the slug is taken at face value.
 */
export function getEffectiveHoliday(
	holidaySlug: string | undefined,
	date: string | undefined
) {
	const holidayInfo = holidaySlug ? getHolidayBySlug(holidaySlug) : undefined
	if (!holidayInfo || !date) return holidayInfo
	const matches = getHolidaySlug(getHolidayForDate(date)?.name ?? '') === holidaySlug
	return matches ? holidayInfo : undefined
}

export function getHolidayForDate(date: string) {
	const dow = getDayOfWeek(date) as keyof typeof ranges
	const holiday = holidays.find((h) => {
		const diff = differenceInCalendarDays(h.observedDate, date)
		return diff >= ranges[dow][0] && diff <= ranges[dow][1]
	})
	return holiday
}
