import { describe, expect, it } from 'vitest'
import {
	describeToday,
	formatMinute,
	getStartMinute,
	getTicks,
	toMinute,
} from './graphHelpers'

const at = (time: string, percent: number) => ({
	minute: toMinute(time),
	percent,
})

describe('formatMinute', () => {
	it('formats the times the db uses', () => {
		expect(formatMinute(toMinute('09:05:00'))).toBe('9:05 AM')
		expect(formatMinute(toMinute('12:00:00'))).toBe('12:00 PM')
		expect(formatMinute(toMinute('00:15:00'))).toBe('12:15 AM')
	})
})

describe('getStartMinute', () => {
	it('starts four hours before departure, on the hour', () => {
		expect(getStartMinute(toMinute('11:00'), [[at('10:45', 0)]])).toBe(
			toMinute('07:00'),
		)
		expect(getStartMinute(toMinute('15:35'), [])).toBe(toMinute('11:00'))
	})

	it('starts earlier when a sailing filled before that', () => {
		const lines = [
			[at('09:00', 20), at('10:15', 0), at('10:30', 5), at('10:45', 0)],
			[at('14:30', 0)],
		]
		expect(getStartMinute(toMinute('15:00'), lines)).toBe(toMinute('09:00'))
	})

	it("starts earlier when today's readings haven't got that far", () => {
		const today = [at('00:15', 20), at('07:15', 18)]
		expect(getStartMinute(toMinute('15:00'), [], today)).toBe(toMinute('06:00'))
	})

	it("doesn't start before midnight", () => {
		expect(getStartMinute(toMinute('02:00'), [])).toBe(0)
		expect(getStartMinute(toMinute('15:15'), [[at('00:15', 0)]])).toBe(0)
	})
})

describe('getTicks', () => {
	const ticks = (start: string, sailing: string) =>
		getTicks(toMinute(start), toMinute(sailing)).map(formatMinute)

	it('shows every hour up to departure', () => {
		expect(ticks('07:00', '11:00')).toEqual([
			'7:00 AM',
			'8:00 AM',
			'9:00 AM',
			'10:00 AM',
			'11:00 AM',
		])
	})

	it("leaves out an hour that's too close to departure", () => {
		expect(ticks('16:00', '20:15')).toEqual([
			'4:00 PM',
			'5:00 PM',
			'6:00 PM',
			'7:00 PM',
			'8:15 PM',
		])
	})

	it('spreads out over a long day', () => {
		expect(ticks('06:00', '15:00')).toEqual([
			'6:00 AM',
			'8:00 AM',
			'10:00 AM',
			'12:00 PM',
			'3:00 PM',
		])
		expect(ticks('00:00', '15:15').length).toBeLessThanOrEqual(6)
	})
})

describe('describeToday', () => {
	const past = [
		[at('09:45', 44), at('10:00', 31), at('10:15', 25)],
		[at('09:45', 52), at('10:15', 36)],
	]

	it('compares today with past weeks at the same time of day', () => {
		expect(
			describeToday([at('09:45', 35), at('10:00', 24)], past, 'Mondays'),
		).toBe('Today: 24% left at 10:00 AM. Past Mondays had 31–52% left by then.')
	})

	it('says when it is full', () => {
		expect(describeToday([at('10:15', 0)], past, 'Mondays')).toBe(
			'Today: full as of 10:15 AM. Past Mondays had 25–36% left by then.',
		)
		expect(describeToday([at('10:15', 4)], [[at('10:00', 0)]], 'Fridays')).toBe(
			'Today: 4% left at 10:15 AM. Past Fridays were full by then.',
		)
	})

	it('leaves out the comparison when there is nothing to compare', () => {
		expect(describeToday([at('09:30', 50)], past, 'Mondays')).toBe(
			'Today: 50% left at 9:30 AM.',
		)
	})

	it('says when there are no readings yet', () => {
		expect(describeToday([], past, 'Mondays')).toBe(
			'No readings for today yet.',
		)
	})
})
