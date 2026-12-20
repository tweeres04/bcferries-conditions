import { NextRequest, NextResponse } from 'next/server'
import { storeEntries } from '@/app/storeEntries'
import { checkScrapeHealth, type ScrapeProblem } from '@/lib/scrapeHealth'
import { pingHeartbeat, reportScrapeHealth } from '@/lib/alerts'

export async function POST(request: NextRequest) {
	const apiKey = process.env.CRON_API_KEY
	if (!apiKey) {
		// Fail closed in production: an unset key used to leave the endpoint open
		// to anyone. Local development still works without a key.
		if (process.env.NODE_ENV === 'production') {
			const problem: ScrapeProblem = {
				route: 'all',
				kind: 'not-configured',
				detail:
					'CRON_API_KEY is not set on the app, so scrape requests are refused. Set it in .env for both the app and cron containers.',
			}
			await reportScrapeHealth([problem])
			await pingHeartbeat(false)
			return NextResponse.json({ problems: [problem] }, { status: 503 })
		}
	} else if (request.headers.get('authorization') !== `Bearer ${apiKey}`) {
		return new NextResponse(null, { status: 401 })
	}

	try {
		const { entries, reports } = await storeEntries()
		const problems = checkScrapeHealth(reports, entries)
		await reportScrapeHealth(problems)
		await pingHeartbeat(problems.length === 0)
		// A non-2xx status makes `curl -f` in the cron container log the failure
		return NextResponse.json(
			{
				stored: reports.reduce((n, r) => n + r.rows - (r.skipped ?? 0), 0),
				reports,
				problems,
			},
			{ status: problems.length ? 500 : 200 },
		)
	} catch (err) {
		const problem: ScrapeProblem = {
			route: 'all',
			kind: 'crashed',
			detail: String(err),
		}
		await reportScrapeHealth([problem])
		await pingHeartbeat(false)
		return NextResponse.json({ problems: [problem] }, { status: 500 })
	}
}
