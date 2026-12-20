import { differenceInCalendarDays, getDay, formatISO } from 'date-fns'
import { TZDate, tz } from '@date-fns/tz'

type Holiday = {
	date: string
	name: string
	observedDate: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

// Day of week (0 = Sunday) for a calendar date, independent of the host time zone
const dayOfWeek = (y: number, m: number, d: number) =>
	new Date(Date.UTC(y, m - 1, d)).getUTCDay()

// nth (1-based) occurrence of a weekday in a month
function nthWeekday(y: number, m: number, weekday: number, n: number) {
	const first = dayOfWeek(y, m, 1)
	return iso(y, m, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7)
}

// Anonymous Gregorian algorithm for Easter Sunday
function easterSunday(y: number) {
	const a = y % 19
	const b = Math.floor(y / 100)
	const c = y % 100
	const d = Math.floor(b / 4)
	const e = b % 4
	const f = Math.floor((b + 8) / 25)
	const g = Math.floor((b - f + 1) / 3)
	const h = (19 * a + b - d - g + 15) % 30
	const i = Math.floor(c / 4)
	const k = c % 4
	const l = (32 + 2 * e + 2 * i - h - k) % 7
	const m = Math.floor((a + 11 * h + 22 * l) / 451)
	const month = Math.floor((h + l - 7 * m + 114) / 31)
	const day = ((h + l - 7 * m + 114) % 31) + 1
	return { month, day }
}

function addDaysIso(y: number, m: number, d: number, days: number) {
	const t = new Date(Date.UTC(y, m - 1, d + days))
	return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

// A fixed-date holiday on a weekend is observed the following Monday
function fixed(y: number, m: number, d: number, name: string): Holiday {
	const dow = dayOfWeek(y, m, d)
	const shift = dow === 6 ? 2 : dow === 0 ? 1 : 0
	return { date: iso(y, m, d), name, observedDate: addDaysIso(y, m, d, shift) }
}

function onDate(date: string, name: string): Holiday {
	return { date, name, observedDate: date }
}

/**
 * BC statutory holidays for a year, computed from the rules so the list never
 * runs out. Boxing Day isn't a BC statutory holiday; National Day for Truth and
 * Reconciliation became one in 2023.
 */
export function getBcHolidays(y: number): Holiday[] {
	const easter = easterSunday(y)
	// Victoria Day: the Monday before May 25
	const may24Dow = dayOfWeek(y, 5, 24)
	const victoriaDay = addDaysIso(y, 5, 24, -((may24Dow + 6) % 7))
	const list: Holiday[] = [
		fixed(y, 1, 1, 'New Year’s Day'),
		onDate(nthWeekday(y, 2, 1, 3), 'Family Day'),
		onDate(addDaysIso(y, easter.month, easter.day, -2), 'Good Friday'),
		onDate(victoriaDay, 'Victoria Day'),
		fixed(y, 7, 1, 'Canada Day'),
		onDate(nthWeekday(y, 8, 1, 1), 'British Columbia Day'),
		onDate(nthWeekday(y, 9, 1, 1), 'Labour Day'),
		...(y >= 2023
			? [fixed(y, 9, 30, 'National Day for Truth and Reconciliation')]
			: []),
		onDate(nthWeekday(y, 10, 1, 2), 'Thanksgiving'),
		fixed(y, 11, 11, 'Remembrance Day'),
		fixed(y, 12, 25, 'Christmas Day'),
	]
	return list
}

// Covers the whole archive (scraping began March 2024) and years ahead, so
// holiday pages, the sitemap and holiday tagging keep working without edits.
const FIRST_YEAR = 2024
const LAST_YEAR = Math.max(2040, new Date().getUTCFullYear() + 3)

export const holidays: Holiday[] = Array.from(
	{ length: LAST_YEAR - FIRST_YEAR + 1 },
	(_, i) => getBcHolidays(FIRST_YEAR + i)
).flat()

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
	const dow = getDay(date, { in: tz('America/Vancouver') }) as keyof typeof ranges
	const holiday = holidays.find((h) => {
		const diff = differenceInCalendarDays(h.observedDate, date)
		return diff >= ranges[dow][0] && diff <= ranges[dow][1]
	})
	return holiday
}
