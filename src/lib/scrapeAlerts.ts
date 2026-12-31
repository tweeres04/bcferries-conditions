import { isEqual } from 'lodash'
import { Resend } from 'resend'
import { OWNER_EMAIL } from './ownerEmail'

/** What went wrong in a scrape, by route or step */
export type ScrapeProblems = Record<string, string>

type SendEmail = (email: { subject: string; text: string }) => Promise<void>

// Scrapes run every 15 minutes, and one or two in a row often fail by themselves
const RUNS_BEFORE_ALERT = 4
const REMIND_AFTER_MS = 24 * 60 * 60 * 1000

/**
 * Emails when something has failed for an hour, when that changes, once a day
 * while it lasts, and when it's fixed. It counts in memory, so a restart starts
 * the hour again.
 */
export function createScrapeAlerts(sendEmail: SendEmail) {
	let runsFailed: Record<string, number> = {}
	let lastAlert: { names: string[]; sentAt: number } = { names: [], sentAt: 0 }

	return async function alertOnProblems(
		problems: ScrapeProblems,
		now = Date.now(),
	) {
		const failing = Object.keys(problems).sort()
		runsFailed = Object.fromEntries(
			failing.map((name) => [name, (runsFailed[name] ?? 0) + 1]),
		)

		const names = failing.filter(
			(name) => runsFailed[name] >= RUNS_BEFORE_ALERT,
		)
		const isReminderDue =
			names.length > 0 && now - lastAlert.sentAt >= REMIND_AFTER_MS
		if (isEqual(names, lastAlert.names) && !isReminderDue) return

		try {
			await sendEmail(
				names.length > 0
					? {
							subject: `Ferry scraper problem: ${names.join(', ')}`,
							text: [
								'These have been failing for at least an hour:',
								...names.map((name) => `- ${name}: ${problems[name]}`),
								"You'll get another email if this changes, once a day while it lasts, and when it's fixed.",
							].join('\n\n'),
						}
					: {
							subject: 'Ferry scraper is working again',
							text: `Fixed: ${lastAlert.names.join(', ')}`,
						},
			)
			lastAlert = { names, sentAt: now }
		} catch (err) {
			// Leaves lastAlert alone, so the next scrape tries again
			console.error("Couldn't send the scraper alert:", err)
		}
	}
}

export const alertOnProblems = createScrapeAlerts(async (email) => {
	const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
		from: 'Ferry scraper alerts <onboarding@resend.dev>',
		to: OWNER_EMAIL,
		...email,
	})
	if (error) throw new Error(error.message)
})
