import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createScrapeAlerts, type ScrapeProblems } from './scrapeAlerts'

const RUN = 15 * 60 * 1000
const blocked = { 'SWB-TSA': 'Request failed with status code 302' }

describe('scrape alerts', () => {
	const sendEmail = vi.fn()
	let alert: ReturnType<typeof createScrapeAlerts>
	let now: number

	async function scrape(problems: ScrapeProblems, times = 1) {
		for (let i = 0; i < times; i++) {
			now += RUN
			await alert(problems, now)
		}
	}
	const subjects = () => sendEmail.mock.calls.map(([email]) => email.subject)

	beforeEach(() => {
		sendEmail.mockReset()
		alert = createScrapeAlerts(sendEmail)
		now = Date.parse('2026-12-16T00:00:00-07:00')
	})

	it('emails once something has failed four times in a row', async () => {
		await scrape(blocked, 3)
		expect(sendEmail).not.toHaveBeenCalled()

		await scrape(blocked)
		expect(subjects()).toEqual(['Ferry scraper problem: SWB-TSA'])
		expect(sendEmail.mock.calls[0][0].text).toContain(
			'- SWB-TSA: Request failed with status code 302',
		)
	})

	it('ignores failures that fix themselves', async () => {
		await scrape(blocked, 3)
		await scrape({})
		await scrape(blocked, 3)
		await scrape({})
		expect(sendEmail).not.toHaveBeenCalled()
	})

	it('reminds once a day while it lasts, then says when it is fixed', async () => {
		await scrape(blocked, 4 + 95)
		expect(sendEmail).toHaveBeenCalledTimes(1)
		await scrape(blocked)
		expect(sendEmail).toHaveBeenCalledTimes(2)

		await scrape({}, 10)
		expect(subjects().slice(2)).toEqual(['Ferry scraper is working again'])
	})

	it('emails again when another route starts failing', async () => {
		await scrape(blocked, 4)
		await scrape({ ...blocked, 'LNG-HSB': 'timeout' }, 4)
		expect(subjects()).toEqual([
			'Ferry scraper problem: SWB-TSA',
			'Ferry scraper problem: LNG-HSB, SWB-TSA',
		])
	})

	it('tries again on the next scrape if the email fails', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
		sendEmail.mockRejectedValueOnce(new Error('Resend is down'))
		await scrape(blocked, 5)
		expect(sendEmail).toHaveBeenCalledTimes(2)
		await scrape(blocked)
		expect(sendEmail).toHaveBeenCalledTimes(2)
		logged.mockRestore()
	})
})
