import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/app/storeEntries', () => ({ storeEntries: vi.fn() }))
vi.mock('@/lib/alerts', () => ({
	reportScrapeHealth: vi.fn(async () => true),
	pingHeartbeat: vi.fn(async () => {}),
}))

import { POST } from './route'
import { storeEntries } from '@/app/storeEntries'
import { reportScrapeHealth } from '@/lib/alerts'

const request = (auth?: string) =>
	new NextRequest('http://localhost/api/store_entries', {
		method: 'POST',
		headers: auth ? { authorization: auth } : {},
	})

describe('POST /api/store_entries', () => {
	beforeEach(() => vi.clearAllMocks())
	afterEach(() => vi.unstubAllEnvs())

	it('refuses requests in production when CRON_API_KEY is unset, and alerts', async () => {
		vi.stubEnv('NODE_ENV', 'production')
		vi.stubEnv('CRON_API_KEY', '')
		const res = await POST(request())
		expect(res.status).toBe(503)
		expect(storeEntries).not.toHaveBeenCalled()
		expect(reportScrapeHealth).toHaveBeenCalledOnce()
	})

	it('rejects a wrong key', async () => {
		vi.stubEnv('CRON_API_KEY', 'secret')
		const res = await POST(request('Bearer nope'))
		expect(res.status).toBe(401)
		expect(storeEntries).not.toHaveBeenCalled()
	})

	it('returns 500 and reports problems when a route scrapes nothing', async () => {
		vi.stubEnv('CRON_API_KEY', 'secret')
		vi.mocked(storeEntries).mockResolvedValue({
			entries: [],
			reports: [{ route: 'SWB-TSA', rows: 0 }],
		})
		const res = await POST(request('Bearer secret'))
		expect(res.status).toBe(500)
		const body = await res.json()
		expect(body.problems[0].kind).toBe('no-sailings')
		expect(reportScrapeHealth).toHaveBeenCalledWith(body.problems)
	})

	it('returns 200 when every route stored data', async () => {
		vi.stubEnv('CRON_API_KEY', 'secret')
		vi.mocked(storeEntries).mockResolvedValue({
			entries: [
				{
					route: 'SWB-TSA',
					time: '3:00 pm',
					vessel: 'Spirit',
					overallPercent: '42',
					vehiclePercent: '40',
					truckPercent: '50',
					fullMessage: null,
					eta: null,
					departure: null,
					isTomorrow: null,
				},
			],
			reports: [{ route: 'SWB-TSA', rows: 1 }],
		})
		const res = await POST(request('Bearer secret'))
		expect(res.status).toBe(200)
		expect((await res.json()).stored).toBe(1)
	})
})
