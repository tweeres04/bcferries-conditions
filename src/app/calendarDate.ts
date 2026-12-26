import { format, getDay, parseISO } from 'date-fns'
import { tz } from '@date-fns/tz'

// A YYYY-MM-DD date has no time zone, so parse and read it in the same one.
// Mixing the server's zone or UTC with Vancouver gives the day before.
// Database dates can have a midnight time on the end, which we drop.
function parseCalendarDate(date: string) {
	return parseISO(date.slice(0, 10), { in: tz('America/Vancouver') })
}

/** Day of the week for a calendar date, where 0 is Sunday */
export function getDayOfWeek(date: string) {
	return getDay(parseCalendarDate(date))
}

/** Formats a calendar date like "Fri Dec 25, 2026" */
export function formatCalendarDate(date: string) {
	return format(parseCalendarDate(date), 'E MMM d, yyyy')
}
