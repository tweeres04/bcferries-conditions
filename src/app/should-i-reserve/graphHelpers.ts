import { formatTime } from '../formatTime'

/** Space left at a time of day, in minutes since midnight */
export type Reading = { minute: number; percent: number }

export type SailingLine = {
	label: string
	isLongWeekend: boolean
	readings: Reading[]
}

/** Minutes since midnight for a db sailing time, eg: 09:30:00 is 570 */
export function toMinute(time: string) {
	const [hours, minutes] = time.split(':').map(Number)
	return hours * 60 + minutes
}

/** Formats minutes since midnight, eg: 570 is 9:30 AM */
export function formatMinute(minute: number) {
	const hours = Math.floor(minute / 60)
	return formatTime(`${hours}:${String(minute % 60).padStart(2, '0')}`)
}

/**
 * Most sailings barely change until a few hours before departure, so start four
 * hours before, or an hour before the first one filled if that's earlier. If
 * it's still early today, start sooner so that today's line shows up.
 */
export function getStartMinute(
	sailingMinute: number,
	lines: Reading[][],
	today: Reading[] = [],
) {
	const fills = lines.flatMap(
		(readings) => readings.find((r) => r.percent === 0)?.minute ?? [],
	)
	const latestToday = today.slice(-1).map((r) => r.minute)
	const start = Math.min(
		sailingMinute - 4 * 60,
		...[...fills, ...latestToday].map((m) => m - 60),
	)
	return Math.max(0, Math.floor(start / 60) * 60)
}

/** On the hour, few enough to fit on a phone, and always ending at departure */
export function getTicks(startMinute: number, sailingMinute: number) {
	const step = Math.ceil((sailingMinute - startMinute) / 60 / 5) * 60
	const ticks = []
	for (let m = startMinute; m < sailingMinute - step / 2; m += step) {
		ticks.push(m)
	}
	return [...ticks, sailingMinute]
}

/** Says how full today's sailing is, and how past weeks compared at that time of day */
export function describeToday(
	today: Reading[],
	pastLines: Reading[][],
	dayName: string,
) {
	const latest = today[today.length - 1]
	if (!latest) return 'No readings for today yet.'

	const time = formatMinute(latest.minute)
	const now =
		latest.percent === 0
			? `Today: full as of ${time}.`
			: `Today: ${latest.percent}% left at ${time}.`

	const past = pastLines.flatMap(
		(readings) =>
			readings.filter((r) => r.minute <= latest.minute).pop()?.percent ?? [],
	)
	if (past.length === 0) return now

	const min = Math.min(...past)
	const max = Math.max(...past)
	if (max === 0) return `${now} Past ${dayName} were full by then.`

	const range = min === max ? `${min}%` : `${min}–${max}%`
	return `${now} Past ${dayName} had ${range} left by then.`
}
