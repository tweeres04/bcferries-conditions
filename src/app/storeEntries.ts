import scrapeIt from 'scrape-it'
import { addDays, formatISO } from 'date-fns'

import * as schema from '@/schema'
import { getDb } from './getDb'
import { TZDate } from '@date-fns/tz'
import { type ScrapeProblems } from '@/lib/scrapeAlerts'

// BC Ferries redirects requests that use the HTTP library's default name, so say
// who we are and where to reach us
const USER_AGENT =
	'Mozilla/5.0 (compatible; BCFerriesConditionsAnalytics; +https://bcferries-conditions.tweeres.ca)'

type ConditionsResult = {
	time: string | null
	route: string
	vessel: string | null
	overallPercent: string | null
	vehiclePercent: string | null
	truckPercent: string | null
	fullMessage: string | null
	eta: string | null
	departure: string | null
	isTomorrow: string | null
}

type ConditionsResultKey = keyof ConditionsResult

function processPercent(s: string) {
	s = s.replace('%', '')
	s = s.toLowerCase() === 'full' ? '0' : s
	return s
}

function emptyStringsToNull(record: ConditionsResult) {
	const newRecord: ConditionsResult = { ...record }
	for (const prop in newRecord) {
		if (newRecord[prop as ConditionsResultKey] === '') {
			newRecord[prop as ConditionsResultKey] = null
		}
	}
	return newRecord
}

async function scrapeRoute(route: string) {
	const { data } = await scrapeIt<{ entries: ConditionsResult[] }>(
		{
			url: `https://www.bcferries.com/current-conditions/${route}`,
			headers: { 'User-Agent': USER_AGENT },
			// A redirect means we're blocked or queued, so don't follow it and
			// mistake the page it lands on for a route with no sailings
			maxRedirects: 0,
			// Without this, a request that hangs never fails, so we'd never hear about it
			timeout: 30_000,
		},
		{
			entries: {
				listItem: 'tr.mobile-friendly-row',
				data: {
					route: {
						convert: () => route,
					},
					time: '.mobile-paragraph .text-lowercase',
					vessel: '.mobile-paragraph a.sailing-ferry-name',
					overallPercent: {
						selector: '.cc-vessel-percent-full',
						convert: processPercent,
					},
					vehiclePercent: {
						selector: '.vehicle-info-link .pcnt:nth-of-type(2)',
						convert: processPercent,
					},
					truckPercent: {
						selector: '.vehicle-info-link .pcnt:nth-of-type(4)',
						convert: processPercent,
					},
					fullMessage: {
						selector: '.percentage-full .font-size-22',
					},
					eta: {
						selector: '.cc-message-updates',
						convert: (m: string) =>
							m.includes('ETA') ? m.replace(/ETA\n +:\n +/, '') : '',
					},
					departure: {
						selector: '.mobile-paragraph .font-italic',
						convert: (d) => d.replace(/Departed\s\n\s+/, ''),
					},
					isTomorrow: {
						selector: '.next-day-sailing',
						convert: (t: string) => (t.includes('Tomorrow') ? true : false),
					},
				},
			},
		}
	)
	return data.entries
}

export async function getConditions() {
	'use server'

	const routes = [
		'SWB-TSA',
		'TSA-SWB',
		'NAN-HSB',
		'HSB-LNG',
		'LNG-HSB',
		'TSA-DUK',
		'DUK-TSA',
	]

	const entries: ConditionsResult[] = []
	const problems: ScrapeProblems = {}
	const results = await Promise.allSettled(routes.map(scrapeRoute))
	results.forEach((result, i) => {
		if (result.status === 'rejected') {
			problems[routes[i]] = String(result.reason)
		} else if (result.value.length === 0) {
			problems[routes[i]] = 'The page loaded, but it had no sailings'
		} else {
			entries.push(...result.value.map(emptyStringsToNull))
		}
	})

	// Sailings have no percentage once they've left or been cancelled, so one
	// route without any is normal in the evening. All of them at once isn't.
	const stillToLeave = entries.filter((e) => !e.departure)
	if (
		stillToLeave.length > 0 &&
		stillToLeave.every((e) => e.overallPercent === null)
	) {
		problems['Space left'] = 'No sailing on any route has a percentage'
	}

	return { entries, problems }
}

/** Saves the current conditions, and returns anything that went wrong on the way */
export async function storeEntries() {
	const { entries, problems } = await getConditions()
	const db = getDb()

	await Promise.all(
		entries.map((e) => {
			const todayInBc = TZDate.tz('America/Vancouver')
			const date = formatISO(e.isTomorrow ? addDays(todayInBc, 1) : todayInBc, {
				representation: 'date',
			})
			const full = e.fullMessage?.toLowerCase() === 'full' ? true : false
			return db.insert(schema.entries).values({
				date,
				time: e.time,
				route: e.route,
				vessel: e.vessel,
				overallPercent: full ? '0' : e.overallPercent,
				vehiclePercent: full ? '0' : e.vehiclePercent,
				truckPercent: full ? '0' : e.truckPercent,
				full,
				eta: e.eta,
				departure: e.departure,
			})
		})
	)

	return problems
}
