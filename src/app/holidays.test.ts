import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
	getBcHolidays,
	holidays,
	getHolidayForDate,
	getHolidaySlug,
	getNextOccurrence,
	getHolidayBySlug,
	getUniqueHolidays,
	getEffectiveHoliday,
} from './holidays'

describe('getHolidaySlug', () => {
	it('lowercases and hyphenates', () => {
		expect(getHolidaySlug('Family Day')).toBe('family-day')
		expect(getHolidaySlug('Canada Day')).toBe('canada-day')
		expect(getHolidaySlug('Labour Day')).toBe('labour-day')
	})

	it('strips apostrophes', () => {
		expect(getHolidaySlug("New Year's Day")).toBe('new-years-day')
	})

	it('handles multi-word holidays', () => {
		expect(getHolidaySlug('National Day for Truth and Reconciliation')).toBe(
			'national-day-for-truth-and-reconciliation'
		)
	})

	it('round-trips through getHolidayBySlug', () => {
		const unique = getUniqueHolidays()
		for (const { name, slug } of unique) {
			expect(getHolidaySlug(name)).toBe(slug)
			expect(getHolidayBySlug(slug)?.slug).toBe(slug)
		}
	})
})

describe('getHolidayForDate', () => {
	it('returns Family Day for Feb 16, 2026 (the holiday itself)', () => {
		const result = getHolidayForDate('2026-02-16')
		expect(result?.name).toBe('Family Day')
	})

	it('returns Family Day for nearby dates within the range window', () => {
		// The range check uses the dow of the QUERY date, not the holiday.
		// Feb 13 is Friday (dow=5), range [-1,4]. diff = Feb16-Feb13 = +3 → within [-1,4] ✓
		// Feb 17 is Tuesday (dow=2), range [-5,0]. diff = Feb16-Feb17 = -1 → within [-5,0] ✓
		expect(getHolidayForDate('2026-02-13')?.name).toBe('Family Day') // 3 days before holiday
		expect(getHolidayForDate('2026-02-17')?.name).toBe('Family Day') // 1 day after holiday
	})

	it('returns undefined for dates far from any holiday', () => {
		expect(getHolidayForDate('2026-03-01')).toBeUndefined()
		expect(getHolidayForDate('2026-06-15')).toBeUndefined()
	})

	it('returns Canada Day for July 1, 2026', () => {
		expect(getHolidayForDate('2026-07-01')?.name).toBe('Canada Day')
	})

	it('returns Good Friday for April 3, 2026', () => {
		expect(getHolidayForDate('2026-04-03')?.name).toBe('Good Friday')
	})
})

describe('getNextOccurrence', () => {
	const PINNED_DATE = new Date('2026-02-11T12:00:00-08:00')

	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(PINNED_DATE)
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('returns Family Day (Feb 16) when today is Feb 11', () => {
		expect(getNextOccurrence('Family Day')).toBe('2026-02-16')
	})

	it('returns a future holiday that has not yet passed', () => {
		expect(getNextOccurrence('Canada Day')).toBe('2026-07-01')
	})

	it('returns undefined for a holiday with no future occurrence in the list', () => {
		// Christmas 2025 has passed; Christmas 2026 is in the list
		// so it should return 2026-12-25
		expect(getNextOccurrence('Christmas Day')).toBe('2026-12-25')
	})

	it('returns undefined for an unknown holiday name', () => {
		expect(getNextOccurrence('Made Up Holiday')).toBeUndefined()
	})

	it('rolls a past holiday over to next year', () => {
		// New Year's Day 2026 is in the past relative to Feb 11, 2026
		expect(getNextOccurrence('New Year’s Day')).toBe('2027-01-01')
	})
})

describe('getEffectiveHoliday', () => {
	it('returns undefined when no holiday slug is provided', () => {
		expect(getEffectiveHoliday(undefined, '2026-02-16')).toBeUndefined()
	})

	it('takes the slug at face value when no date is provided', () => {
		expect(getEffectiveHoliday('family-day', undefined)?.slug).toBe('family-day')
	})

	it('keeps the holiday when the date falls in its window', () => {
		// Feb 16, 2026 is Family Day
		expect(getEffectiveHoliday('family-day', '2026-02-16')?.slug).toBe(
			'family-day'
		)
	})

	it('drops the holiday when the date does not match it', () => {
		// This is the canonical-funnel fix: ?holiday=family-day with a date that
		// isn't Family Day must NOT be treated as a holiday page, so the canonical
		// resolves to an evergreen URL instead of a stale dated holiday URL.
		expect(getEffectiveHoliday('family-day', '2026-06-15')).toBeUndefined()
	})
})

describe('getBcHolidays', () => {
	// The list that was hardcoded before holidays were computed
	const hardcoded2026 = [
		['2026-01-01', 'New Year’s Day', '2026-01-01'],
		['2026-02-16', 'Family Day', '2026-02-16'],
		['2026-04-03', 'Good Friday', '2026-04-03'],
		['2026-05-18', 'Victoria Day', '2026-05-18'],
		['2026-07-01', 'Canada Day', '2026-07-01'],
		['2026-08-03', 'British Columbia Day', '2026-08-03'],
		['2026-09-07', 'Labour Day', '2026-09-07'],
		['2026-09-30', 'National Day for Truth and Reconciliation', '2026-09-30'],
		['2026-10-12', 'Thanksgiving', '2026-10-12'],
		['2026-11-11', 'Remembrance Day', '2026-11-11'],
		['2026-12-25', 'Christmas Day', '2026-12-25'],
	]

	it('matches the previously hardcoded 2026 list exactly', () => {
		expect(
			getBcHolidays(2026).map((h) => [h.date, h.name, h.observedDate])
		).toEqual(hardcoded2026)
	})

	it('computes moving holidays for the archive years and beyond', () => {
		const byName = (y: number) =>
			Object.fromEntries(getBcHolidays(y).map((h) => [h.name, h.observedDate]))
		expect(byName(2024)['Good Friday']).toBe('2024-03-29')
		expect(byName(2024)['Victoria Day']).toBe('2024-05-20')
		expect(byName(2024)['Thanksgiving']).toBe('2024-10-14')
		expect(byName(2025)['Family Day']).toBe('2025-02-17')
		expect(byName(2025)['Good Friday']).toBe('2025-04-18')
		expect(byName(2025)['British Columbia Day']).toBe('2025-08-04')
		expect(byName(2027)['Family Day']).toBe('2027-02-15')
		expect(byName(2027)['Good Friday']).toBe('2027-03-26')
		expect(byName(2027)['Victoria Day']).toBe('2027-05-24')
		expect(byName(2028)['Good Friday']).toBe('2028-04-14')
	})

	it('moves weekend fixed-date holidays to the Monday', () => {
		const christmas2027 = getBcHolidays(2027).find(
			(h) => h.name === 'Christmas Day'
		)
		// Dec 25, 2027 is a Saturday
		expect(christmas2027?.date).toBe('2027-12-25')
		expect(christmas2027?.observedDate).toBe('2027-12-27')
		// Jul 1, 2029 is a Sunday
		expect(
			getBcHolidays(2029).find((h) => h.name === 'Canada Day')?.observedDate
		).toBe('2029-07-02')
	})

	it('covers the whole archive, from 2024', () => {
		expect(holidays[0].date.startsWith('2024')).toBe(true)
	})
})

describe('holidays after the old list ran out', () => {
	it('recognizes Family Day 2027 (the old list ended Dec 25, 2026)', () => {
		expect(getHolidayForDate('2027-02-15')?.name).toBe('Family Day')
	})

	it('still has a next occurrence for every holiday years from now', () => {
		vi.useFakeTimers()
		vi.setSystemTime(new Date('2035-06-01T12:00:00-07:00'))
		try {
			for (const { name } of getUniqueHolidays()) {
				expect(getNextOccurrence(name)).toBeDefined()
			}
		} finally {
			vi.useRealTimers()
		}
	})
})
