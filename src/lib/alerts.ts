import { Resend } from 'resend'
import type { ScrapeProblem } from './scrapeHealth'
import { OWNER_EMAIL } from './ownerEmail'

export type SendAlert = (subject: string, text: string) => Promise<void>

/** Repeat an unchanged alert at most this often */
export const REMIND_AFTER_MS = 6 * 60 * 60 * 1000

// Lives for as long as the server process. After a restart a still-failing
// scrape alerts once more, which is fine.
const state: { failingKey: string | null; lastSentAt: number } = {
	failingKey: null,
	lastSentAt: 0,
}

export function resetAlertState() {
	state.failingKey = null
	state.lastSentAt = 0
}

const sendEmail: SendAlert = async (subject, text) => {
	const apiKey = process.env.RESEND_API_KEY
	if (!apiKey) {
		console.error(
			'RESEND_API_KEY is not configured; alert not emailed:',
			subject,
		)
		return
	}
	const { error } = await new Resend(apiKey).emails.send({
		from: 'BC Ferries Conditions alerts <onboarding@resend.dev>',
		to: process.env.ALERT_EMAIL || OWNER_EMAIL,
		subject,
		text,
	})
	if (error) console.error('Failed to send alert email:', error)
}

/**
 * Emails the owner when scraping starts failing, again if the failure changes
 * or is still going after six hours, and once when it recovers.
 */
export async function reportScrapeHealth(
	problems: ScrapeProblem[],
	{
		send = sendEmail,
		now = Date.now(),
	}: { send?: SendAlert; now?: number } = {},
) {
	if (problems.length) {
		for (const p of problems) {
			console.error(`Scrape problem [${p.route}] ${p.kind}: ${p.detail}`)
		}
		const key = problems
			.map((p) => `${p.route}:${p.kind}`)
			.sort()
			.join('|')
		if (key === state.failingKey && now - state.lastSentAt < REMIND_AFTER_MS) {
			return false
		}
		const routes = Array.from(new Set(problems.map((p) => p.route)))
		const text = [
			'The scraper hit problems on the last run. Data for these routes is not being collected until this is fixed.',
			'',
			...problems.map((p) => `- ${p.route}: ${p.detail}`),
			'',
			'You will get another email if this changes, every 6 hours while it lasts, and once when it recovers.',
		].join('\n')
		await send(`Scraper failing: ${routes.join(', ')}`, text)
		state.failingKey = key
		state.lastSentAt = now
		return true
	}
	if (state.failingKey) {
		await send(
			'Scraper recovered',
			'The last run stored data for every route again.',
		)
		resetAlertState()
		return true
	}
	return false
}

/**
 * Optional dead-man's switch (e.g. healthchecks.io). If the server or cron
 * stops entirely, no alert above can fire; a missed ping can.
 */
export async function pingHeartbeat(healthy: boolean) {
	const url = process.env.HEALTHCHECK_PING_URL
	if (!url) return
	try {
		await fetch(healthy ? url : `${url.replace(/\/$/, '')}/fail`, {
			signal: AbortSignal.timeout(10_000),
		})
	} catch (err) {
		console.error('Heartbeat ping failed:', err)
	}
}
