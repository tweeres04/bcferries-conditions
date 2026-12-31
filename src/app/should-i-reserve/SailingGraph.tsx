'use client'

import { ReactNode, useEffect, useRef } from 'react'
import type { Chart } from 'chart.js'
import {
	SailingLine,
	formatMinute,
	getStartMinute,
	getTicks,
	toMinute,
} from './graphHelpers'

const PAST_COLOR = '#9ca3af'
const LONG_WEEKEND_COLOR = '#4b5563'
const TEXT_COLOR = '#6b7280'
const GRID_COLOR = '#e5e7eb'

type Props = {
	sailing: string
	dayName: string
	lines: SailingLine[]
}

export default function SailingGraph({ sailing, dayName, lines }: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		let chart: Chart | undefined
		let cancelled = false

		const sailingMinute = toMinute(sailing)
		const startMinute = getStartMinute(
			sailingMinute,
			lines.map((l) => l.readings),
		)

		async function draw() {
			// Loaded here so the page doesn't wait for it when there's no graph
			const { Chart } = await import('chart.js/auto')
			if (cancelled || !canvasRef.current) return

			chart = new Chart(canvasRef.current, {
				type: 'line',
				data: {
					datasets: lines.map((line) => ({
						label: line.label,
						data: line.readings
							.filter(
								(r) => r.minute >= startMinute && r.minute <= sailingMinute,
							)
							.map((r) => ({ x: r.minute, y: r.percent })),
						borderColor: line.isLongWeekend ? LONG_WEEKEND_COLOR : PAST_COLOR,
						backgroundColor: line.isLongWeekend
							? LONG_WEEKEND_COLOR
							: PAST_COLOR,
						borderDash: line.isLongWeekend ? [6, 4] : [],
						borderWidth: 2,
						// Keep the bottom half of a line that's sitting on 0%
						clip: 2,
					})),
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
	}, [sailing, lines])

	return (
		<figure className="not-prose my-4">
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
