import { NextRequest, NextResponse } from 'next/server'
import { storeEntries } from '@/app/storeEntries'
import { alertOnProblems, type ScrapeProblems } from '@/lib/scrapeAlerts'

export async function POST(request: NextRequest) {
	const apiKey = process.env.CRON_API_KEY
	if (apiKey) {
		const authHeader = request.headers.get('authorization')
		if (authHeader !== `Bearer ${apiKey}`) {
			return new NextResponse(null, { status: 401 })
		}
	}

	let problems: ScrapeProblems
	try {
		problems = await storeEntries()
	} catch (err) {
		problems = { 'Saving readings': String(err) }
	}

	await alertOnProblems(problems)

	if (Object.keys(problems).length > 0) {
		console.error('Scrape problems:', problems)
		return NextResponse.json({ problems }, { status: 500 })
	}

	return new NextResponse(null, { status: 204 })
}
