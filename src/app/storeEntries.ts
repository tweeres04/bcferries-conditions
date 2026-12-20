import scrapeIt from 'scrape-it'
import { addDays, formatISO } from 'date-fns'

import * as schema from '@/schema'
import { getDb } from './getDb'
import { TZDate } from '@date-fns/tz'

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
			;(newRecord as Record<string, unknown>)[prop] = null
		}
	}
	return newRecord
}

export const ROUTES = [
	'SWB-TSA',
	'TSA-SWB',
	'NAN-HSB',
	'HSB-LNG',
	'LNG-HSB',
	'TSA-DUK',
	'DUK-TSA',
]

function scrapeOptions(route: string) {
	return {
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
					convert: (d: string) => d.replace(/Departed\s\n\s+/, ''),
				},
				isTomorrow: {
					selector: '.next-day-sailing',
					convert: (t: string) => (t.includes('Tomorrow') ? true : false),
				},
			},
		},
	}
}

/** Parses one route's current-conditions page. Exported for tests. */
export function parseConditionsHtml(html: string, route: string) {
	const data = scrapeIt.scrapeHTML<{ entries: ConditionsResult[] }>(
		html,
		scrapeOptions(route)
	)
	return data.entries.map(emptyStringsToNull)
}

export type RouteReport = {
	route: string
	rows: number
	/** Rows dropped because the sailing time or vessel couldn't be read */
	skipped?: number
	error?: string
}

/**
 * Scrapes every route independently, so one failing route no longer
 * throws away the others' data.
 */
export async function getConditions() {
	const results = await Promise.allSettled(
		ROUTES.map((route) =>
			scrapeIt<{ entries: ConditionsResult[] }>(
				`https://www.bcferries.com/current-conditions/${route}`,
				scrapeOptions(route)
			).then(({ data }) => data.entries.map(emptyStringsToNull))
		)
	)

	const entries: ConditionsResult[] = []
	const reports: RouteReport[] = results.map((result, i) => {
		const route = ROUTES[i]
		if (result.status === 'rejected') {
			return { route, rows: 0, error: String(result.reason) }
		}
		entries.push(...result.value)
		return { route, rows: result.value.length }
	})

	return { entries, reports }
}

export async function storeEntries() {
	const { entries, reports } = await getConditions()
	const db = getDb()

	// Rows without a time or vessel can't be stored (both columns are NOT NULL).
	// Drop them so one odd row can't fail the whole batch, and count them so a
	// selector that stops matching shows up in the health check.
	const valid = entries.filter((e) => e.time && e.vessel)
	for (const report of reports) {
		const dropped = entries.filter(
			(e) => e.route === report.route && !(e.time && e.vessel)
		).length
		if (dropped) report.skipped = dropped
	}

	const rows = valid.map((e) => {
		const todayInBc = TZDate.tz('America/Vancouver')
		const date = formatISO(e.isTomorrow ? addDays(todayInBc, 1) : todayInBc, {
			representation: 'date',
		})
		const full = e.fullMessage?.toLowerCase() === 'full' ? true : false
		return {
			date,
			time: e.time as string,
			route: e.route,
			vessel: e.vessel as string,
			overallPercent: full ? '0' : e.overallPercent,
			vehiclePercent: full ? '0' : e.vehiclePercent,
			truckPercent: full ? '0' : e.truckPercent,
			full,
			eta: e.eta,
			departure: e.departure,
		}
	})

	if (rows.length) {
		await db.insert(schema.entries).values(rows)
	}

	return { entries, reports }
}
