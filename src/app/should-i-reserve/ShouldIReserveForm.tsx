import Link from 'next/link'
import SelectDate from '../SelectDate'
import SelectSailing from './SelectSailing'
import SelectRoute from '../SelectRoute'
import { isRouteCollectingData } from './routeMapping'
import {
	formatISO,
	eachDayOfInterval,
	addMonths,
	format,
	getDay,
	parseISO,
} from 'date-fns'
import { formatCalendarDate, getDayOfWeek } from '../calendarDate'
import { getHolidayForDate } from '../holidays'
import { TZDate, tz } from '@date-fns/tz'
import { selectValue } from '../selectValue'
import { ReactNode, Suspense } from 'react'
import DailySummaryTable from './DailySummaryTable'
import DailySummaryTableSkeleton from './DailySummaryTableSkeleton'
import SailingGraphWithData from './SailingGraphWithData'
import TrackReserveView from '@/components/TrackReserveView'
import { Skeleton } from '@/components/ui/skeleton'

const dowNames = [
	'sunday',
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
]

type Props = {
	title: ReactNode
	routes: { route: string }[]
	sailings: { time: string }[]
	dowEntries?: {
		date: string
		full: string | Date | null
		tracked: boolean
	}[]
	date?: string
	sailing?: string
	route: string
	baseUrl: string
	dow?: number
}

export default function ShouldIReserveForm({
	title,
	routes,
	sailings,
	dowEntries,
	date,
	sailing,
	route,
	baseUrl,
	dow: dowProp,
}: Props) {
	const parsedDate = date
		? parseISO(date, { in: tz('America/Vancouver') })
		: undefined
	const dow =
		dowProp ??
		(parsedDate
			? getDay(parsedDate, { in: tz('America/Vancouver') })
			: undefined)
	const holiday = date ? getHolidayForDate(date) : undefined

	const isToday =
		date ===
		formatISO(TZDate.tz('America/Vancouver'), { representation: 'date' })

	// Weeks without data have nothing to draw
	const graphDates = dowEntries
		?.filter((de) => de.full || de.tracked)
		.map((de) => de.date.slice(0, 10))

	// Value-moment tracking. These two states mirror the two payoffs the UI
	// renders below and are mutually exclusive (the daily summary table only
	// shows before a sailing is picked; the specific forecast only shows after).
	const dailySummaryShown =
		dow !== undefined && !!route && !sailing && sailings.length > 0

	const sailingForecastShown =
		!!date &&
		!!sailing &&
		dow !== undefined &&
		!!dowEntries &&
		dowEntries.some((de) => de.tracked)

	const trackingEvent = sailingForecastShown
		? 'sailing_forecast_viewed'
		: dailySummaryShown
			? 'daily_summary_viewed'
			: null

	const trackingProperties: Record<string, string | number | boolean> | null =
		trackingEvent === 'sailing_forecast_viewed'
			? {
					route,
					sailing_time: sailing as string,
					day_of_week: dowNames[dow as number],
					is_holiday: !!holiday,
					history_weeks: (dowEntries as { full: unknown }[]).length,
				}
			: trackingEvent === 'daily_summary_viewed'
				? {
						route,
						day_of_week: dowNames[dow as number],
						sailing_count: sailings.length,
						is_holiday: !!holiday,
						has_specific_date: !!date,
					}
				: null

	return (
		<div className="container mx-auto prose sm:prose-lg should-i-reserve">
			{trackingEvent && trackingProperties ? (
				<TrackReserveView
					event={trackingEvent}
					properties={trackingProperties}
				/>
			) : null}
			<h1 className="text-2xl sm:text-4xl mb-4 sm:mb-6 min-h-[96px] flex items-center">
				<span>{title}</span>
			</h1>
			<ol className="pl-6 sm:pl-8">
				<li>
					<label htmlFor="route">What route?</label>
					<SelectRoute
						selectRoute={selectValue(baseUrl, 'route')}
						routes={routes}
						defaultValue={route}
					/>
				</li>

				{isRouteCollectingData(route) ? (
					<li>
						<div className="rounded-md border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600 mt-2">
							We just started tracking this route. Check back in a few weeks for
							sailing stats.
						</div>
					</li>
				) : (
					<>
						<li>
							<label htmlFor="date">What date?</label>
							<SelectDate
								dates={eachDayOfInterval({
									start: TZDate.tz('America/Vancouver'),
									end: addMonths(TZDate.tz('America/Vancouver'), 6),
								}).map((s) => ({
									date: formatISO(s, {
										representation: 'date',
									}),
								}))}
								selectDate={selectValue(baseUrl, 'date')}
								defaultValue={date}
							/>
							{isToday && route ? (
								<Link
									href={`/history?${new URLSearchParams({ route, date })}`}
									className="content-link text-sm not-prose"
								>
									See how all of today&apos;s sailings are filling up →
								</Link>
							) : null}
						</li>

						<li>
							<label htmlFor="sailing">What sailing?</label>
							{sailings.length === 0 ? (
								<div className="rounded-md border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600 mt-2">
									No sailing data available yet for this route. We just started
									tracking it. Check back in a few weeks.
								</div>
							) : (
								<SelectSailing
									sailings={sailings}
									selectSailing={selectValue(baseUrl, 'sailing')}
									defaultValue={sailing}
								/>
							)}
							{dow !== undefined && route && !sailing && sailings.length > 0 ? (
								<div className="mt-8 not-prose">
									<label className="font-bold">
										Typical {format(parsedDate || new Date(), 'EEEE')} sailings
										over the past 12 weeks:
									</label>
									<div className="mt-3">
										<Suspense
											key={`${dow}-${route}-${date}`}
											fallback={<DailySummaryTableSkeleton />}
										>
											<DailySummaryTable
												dow={dow}
												route={route}
												date={date}
												baseUrl={baseUrl}
											/>
										</Suspense>
									</div>
								</div>
							) : null}
						</li>
						{date && sailing && dow !== undefined ? (
							<>
								{dowEntries && dowEntries.every((de) => !de.tracked) ? (
									<li>
										<label>Historical data:</label>
										<div className="rounded-md border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600 mt-2">
											We just started tracking this route and sailing. Check
											back in a few weeks for historical capacity data.
										</div>
									</li>
								) : (
									<>
										{holiday ? (
											<li>
												<label>
													{formatCalendarDate(date)} is on a long weekend
												</label>
												<ul>
													<li>
														{holiday.name} on{' '}
														{formatCalendarDate(holiday.observedDate)}
													</li>
													<li>
														The ferries are typically much busier on long
														weekends
													</li>
												</ul>
											</li>
										) : null}
										<li>
											<label>
												Here&apos;s what happened in the last six weeks:
											</label>
											{graphDates?.length ? (
												<Suspense
													key={`${route}-${sailing}-${graphDates[0]}`}
													fallback={<Skeleton className="h-60 my-4" />}
												>
													<SailingGraphWithData
														route={route}
														sailing={sailing}
														dates={graphDates}
														today={isToday ? date : undefined}
													/>
												</Suspense>
											) : null}
											{dowEntries ? (
												<ul>
													{dowEntries.map((de) => {
														const holiday = getHolidayForDate(de.date)
														const linkParams = new URLSearchParams({
															route: route,
															date: de.date.slice(0, 10),
															sailings: sailing,
														})
														return (
															<li
																key={de.date}
																className={
																	holiday
																		? ' text-blue-950 marker:text-blue-200'
																		: undefined
																}
															>
																<a
																	href={`/history?${linkParams}`}
																	target="_blank"
																	className="content-link"
																>
																	{formatCalendarDate(de.date)}
																</a>{' '}
																-{' '}
																{de.full ? (
																	<>Full at {format(de.full, 'h:mm a')}</>
																) : de.tracked ? (
																	<>Didn&apos;t fill up</>
																) : (
																	<>No data</>
																)}{' '}
																{holiday ? (
																	<span
																		className="text-sm bg-blue-100 px-2 py-1 rounded-sm whitespace-nowrap"
																		title={`${holiday.name} on ${formatCalendarDate(
																			holiday.observedDate,
																		)}`}
																	>
																		{getDayOfWeek(de.date) === 3
																			? 'Holiday'
																			: 'Long weekend'}
																	</span>
																) : null}
															</li>
														)
													})}
												</ul>
											) : null}
										</li>
									</>
								)}
								<li>
									<label>When you&apos;re ready, make your reservation:</label>
									<ul>
										<li>
											BC Ferries&apos;{' '}
											<a
												href="https://www.bcferries.com/RouteSelectionPage"
												className="content-link"
											>
												reservation page
											</a>
										</li>
									</ul>
								</li>
							</>
						) : null}
					</>
				)}
			</ol>
		</div>
	)
}
