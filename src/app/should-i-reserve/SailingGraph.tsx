'use client'

import { ReactNode, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { Chart } from 'chart.js'
import {
	Reading,
	SailingLine,
	describeToday,
	formatMinute,
	getStartMinute,
	getTicks,
	toMinute,
} from './graphHelpers'

const TODAY_COLOR = '#2563eb'
const PAST_COLOR = '#9ca3af'
const LONG_WEEKEND_COLOR = '#4b5563'
const TEXT_COLOR = '#6b7280'
const GRID_COLOR = '#e5e7eb'

const REFRESH_MS = 5 * 60 * 1000

type Props = {
	sailing: string
	dayName: string
	lines: SailingLine[]
	/** Today's readings so far, when the visitor picked today */
	today?: Reading[]
}

export default function SailingGraph({
	sailing,
	dayName,
	lines,
	today,
}: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null)
	useRefresh(!!today)

	useEffect(() => {
		let chart: Chart | undefined
		let cancelled = false

		const sailingMinute = toMinute(sailing)
		const startMinute = getStartMinute(
			sailingMinute,
			lines.map((l) => l.readings),
			today,
		)
		const getPoints = (readings: Reading[]) =>
			readings
				.filter((r) => r.minute >= startMinute && r.minute <= sailingMinute)
				.map((r) => ({ x: r.minute, y: r.percent }))
		const todayPoints = getPoints(today ?? [])

		async function draw() {
			// Loaded here so the page doesn't wait for it when there's no graph
			const { Chart } = await import('chart.js/auto')
			if (cancelled || !canvasRef.current) return

			chart = new Chart(canvasRef.current, {
				type: 'line',
				data: {
					datasets: [
						// First, so it's drawn on top
						{
							label: 'Today',
							data: todayPoints,
							borderColor: TODAY_COLOR,
							backgroundColor: TODAY_COLOR,
							borderWidth: 3,
							pointRadius: todayPoints.map((_, i) =>
								i === todayPoints.length - 1 ? 5 : 0,
							),
							clip: 6,
						},
						...lines.map((line) => ({
							label: line.label,
							data: getPoints(line.readings),
							borderColor: line.isLongWeekend ? LONG_WEEKEND_COLOR : PAST_COLOR,
							backgroundColor: line.isLongWeekend
								? LONG_WEEKEND_COLOR
								: PAST_COLOR,
							borderDash: line.isLongWeekend ? [6, 4] : [],
							borderWidth: 2,
							// Keep the bottom half of a line that's sitting on 0%
							clip: 2,
						})),
					],
				},
				options: {
					animation: false,
					maintainAspectRatio: false,
					color: TEXT_COLOR,
					font: { family: getComputedStyle(canvasRef.current).fontFamily },
					interaction: { mode: 'nearest', axis: 'x', intersect: false },
					elements: { point: { radius: 0, hoverRadius: 4 } },
					scales: {
						x: {
							type: 'linear',
							min: startMinute,
							max: sailingMinute,
							grid: { display: false },
							border: { display: false },
							afterBuildTicks: (axis) => {
								axis.ticks = getTicks(startMinute, sailingMinute).map(
									(value) => ({ value }),
								)
							},
							ticks: {
								autoSkip: false,
								maxRotation: 0,
								color: TEXT_COLOR,
								callback: (value) =>
									formatMinute(Number(value)).replace(':00', ''),
							},
						},
						y: {
							min: 0,
							suggestedMax: 20,
							grid: { color: GRID_COLOR },
							border: { display: false },
							ticks: {
								maxTicksLimit: 5,
								precision: 0,
								color: TEXT_COLOR,
								callback: (value) => `${value}%`,
							},
						},
					},
					plugins: {
						legend: { display: false },
						tooltip: {
							displayColors: false,
							callbacks: {
								title: ([item]) => formatMinute(item.parsed.x),
								label: (item) =>
									`${item.dataset.label}: ${
										item.parsed.y === 0 ? 'full' : `${item.parsed.y}% left`
									}`,
							},
						},
					},
				},
			})
		}
		draw()

		return () => {
			cancelled = true
			chart?.destroy()
		}
	}, [sailing, lines, today])

	return (
		<figure className="not-prose my-4">
			{today ? (
				<p className="mb-4">
					{describeToday(
						today,
						lines.map((l) => l.readings),
						dayName,
					)}
				</p>
			) : null}
			<figcaption className="text-sm text-gray-600">
				Space left before departure
			</figcaption>
			<div className="relative h-60 mt-3">
				<canvas
					ref={canvasRef}
					role="img"
					aria-label={`Graph comparing the space left on past ${dayName}. The list below says when each one filled up.`}
				/>
			</div>
			<div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-sm text-gray-600">
				{today?.length ? (
					<LegendItem className="border-solid border-blue-600">
						Today
					</LegendItem>
				) : null}
				{lines.some((l) => !l.isLongWeekend) ? (
					<LegendItem className="border-solid border-gray-400">
						Past {dayName}
					</LegendItem>
				) : null}
				{lines.some((l) => l.isLongWeekend) ? (
					<LegendItem className="border-dashed border-gray-600">
						Long weekends and holidays
					</LegendItem>
				) : null}
			</div>
		</figure>
	)
}

/** Picks up new readings, which come in every 15 minutes */
function useRefresh(enabled: boolean) {
	const router = useRouter()

	useEffect(() => {
		if (!enabled) return

		function refresh() {
			if (document.visibilityState === 'visible') router.refresh()
		}
		const interval = setInterval(refresh, REFRESH_MS)
		document.addEventListener('visibilitychange', refresh)

		return () => {
			clearInterval(interval)
			document.removeEventListener('visibilitychange', refresh)
		}
	}, [enabled, router])
}

function LegendItem({
	className,
	children,
}: {
	className: string
	children: ReactNode
}) {
	return (
		<span className="inline-flex items-center gap-2">
			<span className={`w-5 border-t-2 ${className}`} />
			{children}
		</span>
	)
}
