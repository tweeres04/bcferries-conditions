import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildCanonicalUrl } from './buildCanonicalUrl'
import { formatCalendarDate, getDayOfWeek } from './calendarDate'
import { getHolidayForDate } from './holidays'

// These have to be right whatever time zone the server is set to
describe.each(['UTC', 'America/Vancouver', 'Asia/Tokyo'])(
	'with the server in %s',
	(timeZone) => {
		const originalTimeZone = process.env.TZ

		beforeEach(() => {
			process.env.TZ = timeZone
		})

		afterEach(() => {
			if (originalTimeZone === undefined) delete process.env.TZ
			else process.env.TZ = originalTimeZone
		})

		it('uses the server time zone under test', () => {
			expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone)
		})

		it('gets the weekday of a calendar date', () => {
			expect(getDayOfWeek('2026-12-24')).toBe(4)
			expect(getDayOfWeek('2026-12-20')).toBe(0)
			expect(getDayOfWeek('2026-07-01')).toBe(3)
		})

		it('handles dates from the database with a time on the end', () => {
			expect(getDayOfWeek('2026-12-18 00:00:00+00')).toBe(5)
			expect(formatCalendarDate('2026-12-18 00:00:00+00')).toBe(
				'Fri Dec 18, 2026'
			)
		})

		it('formats a calendar date without shifting it', () => {
			expect(formatCalendarDate('2026-12-25')).toBe('Fri Dec 25, 2026')
		})

		it('canonicalizes a past date to its own weekday', () => {
			expect(buildCanonicalUrl({ date: '2025-12-21' })).toBe(
				'https://bcferries-conditions.tweeres.ca?day=sunday'
			)
		})

		it('counts Thursday to Tuesday as the long weekend', () => {
			// Labour Day is Monday, Sep 7, 2026
			expect(getHolidayForDate('2026-09-02')).toBeUndefined()
			expect(getHolidayForDate('2026-09-03')?.name).toBe('Labour Day')
			expect(getHolidayForDate('2026-09-08')?.name).toBe('Labour Day')
			expect(getHolidayForDate('2026-09-09')).toBeUndefined()
		})

		it('counts only the day itself for a Wednesday holiday', () => {
			expect(getHolidayForDate('2026-06-30')).toBeUndefined()
			expect(getHolidayForDate('2026-07-01')?.name).toBe('Canada Day')
			expect(getHolidayForDate('2026-07-02')).toBeUndefined()
		})
	}
)
