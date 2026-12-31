import { describe, expect, it } from 'vitest'
import {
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
