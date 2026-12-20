import type { RouteReport } from '@/app/storeEntries'

export type ScrapeProblem = {
	route: string
	kind:
		| 'fetch-failed'
		| 'no-sailings'
		| 'unreadable-rows'
		| 'no-capacity'
		| 'not-configured'
		| 'crashed'
	detail: string
}

type ParsedRow = {
	route: string
	overallPercent: string | null
	fullMessage: string | null
}

/**
 * Looks for the signs of a broken scrape: a page that didn't load, a page with
 * no sailings (usually a markup change on bcferries.com), sailings whose time or
 * vessel can't be read, or no capacity numbers at all for a route.
 */
export function checkScrapeHealth(
	reports: RouteReport[],
	entries: ParsedRow[],
): ScrapeProblem[] {
	const problems: ScrapeProblem[] = []
	for (const r of reports) {
		if (r.error) {
			problems.push({ route: r.route, kind: 'fetch-failed', detail: r.error })
			continue
		}
		if (r.rows === 0) {
			problems.push({
				route: r.route,
				kind: 'no-sailings',
				detail:
					'The page loaded but no sailings were found. The page layout has probably changed.',
			})
			continue
		}
		if (r.skipped && r.skipped >= r.rows) {
			problems.push({
				route: r.route,
				kind: 'unreadable-rows',
				detail: `All ${r.rows} sailings were missing a time or vessel name, so none were stored.`,
			})
			continue
		}
		const rows = entries.filter((e) => e.route === r.route)
		const anyCapacity = rows.some(
			(e) =>
				e.overallPercent !== null || e.fullMessage?.toLowerCase() === 'full',
		)
		if (!anyCapacity) {
			problems.push({
				route: r.route,
				kind: 'no-capacity',
				detail: `${r.rows} sailings were found, but none had a capacity percentage or a full flag.`,
			})
		}
	}
	return problems
}
