import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { storeEntries } from '@/app/storeEntries'
import { POST } from './route'

vi.mock('@/app/storeEntries', () => ({ storeEntries: vi.fn(async () => ({})) }))

async function post(authorization?: string) {
	const { status } = await POST(
		new NextRequest('http://localhost/api/store_entries', {
			method: 'POST',
			headers: authorization ? { authorization } : {},
		})
	)
	return status
}

describe('POST /api/store_entries', () => {
	beforeEach(() => {
		vi.mocked(storeEntries).mockClear()
	})
	afterEach(() => {
		vi.unstubAllEnvs()
	})

	it('scrapes only with the right key', async () => {
		vi.stubEnv('CRON_API_KEY', 'secret')
		expect(await post()).toBe(401)
		expect(await post('Bearer wrong')).toBe(401)
		expect(storeEntries).not.toHaveBeenCalled()

		expect(await post('Bearer secret')).toBe(204)
		expect(storeEntries).toHaveBeenCalledOnce()
	})

	it('refuses everything in production without a key', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubEnv('NODE_ENV', 'production')
		vi.stubEnv('CRON_API_KEY', '')
		expect(await post()).toBe(503)
		expect(await post('Bearer ')).toBe(503)
		expect(storeEntries).not.toHaveBeenCalled()
	})

	it('needs no key in development', async () => {
		vi.stubEnv('CRON_API_KEY', '')
		expect(await post()).toBe(204)
	})
})
