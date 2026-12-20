import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
	parseConditionsHtml,
	ROUTES,
	type RouteReport,
} from '@/app/storeEntries'
import { checkScrapeHealth } from './scrapeHealth'
import { reportScrapeHealth, resetAlertState, REMIND_AFTER_MS } from './alerts'
import { conditionsPage, typicalDay } from '@/test/conditionsPage'

// Runs one simulated scrape of every route from canned HTML
function simulateScrape(html: string) {
	const entries = ROUTES.flatMap((route) => parseConditionsHtml(html, route))
	const reports: RouteReport[] = ROUTES.map((route) => ({
		route,
		rows: entries.filter((e) => e.route === route).length,
	}))
	return { entries, reports }
}

describe('parseConditionsHtml', () => {
	it('reads sailings from the current markup', () => {
		const rows = parseConditionsHtml(conditionsPage(typicalDay), 'SWB-TSA')
		expect(rows).toHaveLength(2)
		expect(rows[0]).toMatchObject({
			route: 'SWB-TSA',
			time: '3:00 pm',
			vessel: 'Spirit of British Columbia',
			overallPercent: '42',
		})
		expect(rows[1].overallPercent).toBe('0')
		expect(rows[1].fullMessage).toBe('FULL')
	})

	it('finds nothing once the markup changes', () => {
		const html = conditionsPage(typicalDay, { changed: true })
		expect(parseConditionsHtml(html, 'SWB-TSA')).toHaveLength(0)
	})
})

describe('checkScrapeHealth', () => {
	it('passes a normal scrape', () => {
		const { entries, reports } = simulateScrape(conditionsPage(typicalDay))
		expect(checkScrapeHealth(reports, entries)).toEqual([])
	})

	it('flags a route whose page failed to load, without hiding the others', () => {
		const { entries, reports } = simulateScrape(conditionsPage(typicalDay))
		reports[2] = { route: reports[2].route, rows: 0, error: 'ECONNRESET' }
		const problems = checkScrapeHealth(reports, entries)
		expect(problems).toEqual([
			{ route: ROUTES[2], kind: 'fetch-failed', detail: 'ECONNRESET' },
		])
	})

	it('flags sailings whose time or vessel could not be read', () => {
		const problems = checkScrapeHealth(
			[{ route: 'SWB-TSA', rows: 3, skipped: 3 }],
			[],
		)
		expect(problems[0].kind).toBe('unreadable-rows')
	})

	it('flags a route with sailings but no capacity numbers', () => {
		const html = conditionsPage([
			{ time: '3:00 pm', vessel: 'Spirit', percent: '' },
		])
		const { entries, reports } = simulateScrape(html)
		const problems = checkScrapeHealth(reports, entries)
		expect(problems).toHaveLength(ROUTES.length)
		expect(problems.every((p) => p.kind === 'no-capacity')).toBe(true)
	})
})

describe('reportScrapeHealth', () => {
	beforeEach(() => resetAlertState())

	const failing = [
		{ route: 'SWB-TSA', kind: 'no-sailings' as const, detail: 'none found' },
	]

	it('sends once, then stays quiet while the same failure repeats', async () => {
		const send = vi.fn(async () => {})
		const t0 = 1_000_000
		expect(await reportScrapeHealth(failing, { send, now: t0 })).toBe(true)
		// The next three 15-minute runs fail the same way
		for (let i = 1; i <= 3; i++) {
			await reportScrapeHealth(failing, { send, now: t0 + i * 15 * 60 * 1000 })
		}
		expect(send).toHaveBeenCalledTimes(1)
	})

	it('reminds after six hours of the same failure', async () => {
		const send = vi.fn(async () => {})
		await reportScrapeHealth(failing, { send, now: 0 })
		await reportScrapeHealth(failing, { send, now: REMIND_AFTER_MS })
		expect(send).toHaveBeenCalledTimes(2)
	})

	it('alerts again when a different route starts failing', async () => {
		const send = vi.fn(async () => {})
		await reportScrapeHealth(failing, { send, now: 0 })
		await reportScrapeHealth(
			[
				...failing,
				{ route: 'TSA-SWB', kind: 'fetch-failed', detail: 'timeout' },
			],
			{ send, now: 60_000 },
		)
		expect(send).toHaveBeenCalledTimes(2)
	})

	it('sends one recovery email, then nothing while healthy', async () => {
		const send = vi.fn(async (_subject: string, _text: string) => {})
		await reportScrapeHealth(failing, { send, now: 0 })
		await reportScrapeHealth([], { send, now: 1 })
		await reportScrapeHealth([], { send, now: 2 })
		expect(send).toHaveBeenCalledTimes(2)
		expect(send.mock.calls[1][0]).toBe('Scraper recovered')
	})

	it('never alerts while everything is healthy', async () => {
		const send = vi.fn(async () => {})
		await reportScrapeHealth([], { send, now: 0 })
		expect(send).not.toHaveBeenCalled()
	})
})

describe('a markup change on bcferries.com', () => {
	beforeEach(() => resetAlertState())

	it('raises an alert on the first scrape after the change, within 30 minutes', async () => {
		const send = vi.fn(async (_subject: string, _text: string) => {})
		const SCRAPE_EVERY_MS = 15 * 60 * 1000 // cron/crontab runs every 15 minutes
		const changedAt = 0

		// Last scrape before the redesign: healthy, no alert
		let scrape = simulateScrape(conditionsPage(typicalDay))
		await reportScrapeHealth(
			checkScrapeHealth(scrape.reports, scrape.entries),
			{
				send,
				now: changedAt - 60_000,
			},
		)
		expect(send).not.toHaveBeenCalled()

		// The next scheduled scrape sees the new markup
		const firstScrapeAfter = changedAt + SCRAPE_EVERY_MS
		scrape = simulateScrape(conditionsPage(typicalDay, { changed: true }))
		const problems = checkScrapeHealth(scrape.reports, scrape.entries)
		await reportScrapeHealth(problems, { send, now: firstScrapeAfter })

		expect(problems).toHaveLength(ROUTES.length)
		expect(problems.every((p) => p.kind === 'no-sailings')).toBe(true)
		expect(send).toHaveBeenCalledTimes(1)
		expect(firstScrapeAfter - changedAt).toBeLessThanOrEqual(30 * 60 * 1000)
		const [subject, text] = send.mock.calls[0]
		expect(subject).toContain('Scraper failing')
		for (const route of ROUTES) expect(subject).toContain(route)
		expect(text).toContain('page layout has probably changed')
	})
})
