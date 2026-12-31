import { beforeEach, describe, expect, it, vi } from 'vitest'
import scrapeIt from 'scrape-it'
import { getConditions } from './storeEntries'

vi.mock('scrape-it', () => ({ default: vi.fn() }))
vi.mock('./getDb', () => ({ getDb: vi.fn() }))

const toLeave = { time: '3:00 pm', overallPercent: '42', departure: '' }
const departed = { time: '1:00 pm', overallPercent: '', departure: '1:04 pm' }
const cancelled = { time: '5:00 pm', overallPercent: '', departure: '' }

/** Every route returns `usual`, apart from the ones in `routes` */
function mockPages(
	usual: object[],
	routes: Record<string, object[] | Error> = {},
) {
	vi.mocked(scrapeIt).mockImplementation((async ({ url }: { url: string }) => {
		const entries = routes[url.split('/').pop()!] ?? usual
		if (entries instanceof Error) throw entries
		return { data: { entries } }
	}) as unknown as typeof scrapeIt)
}

describe('getConditions', () => {
	beforeEach(() => {
		vi.mocked(scrapeIt).mockReset()
	})

	it('finds no problems on a normal day', async () => {
		mockPages([departed, toLeave])
		const { entries, problems } = await getConditions()
		expect(entries).toHaveLength(14)
		expect(problems).toEqual({})
	})

	it('keeps the other routes when one fails', async () => {
		mockPages([toLeave], {
			'SWB-TSA': new Error('Request failed with status code 302'),
			'LNG-HSB': [],
		})
		const { entries, problems } = await getConditions()
		expect(entries).toHaveLength(5)
		expect(problems).toEqual({
			'SWB-TSA': 'Error: Request failed with status code 302',
			'LNG-HSB': 'The page loaded, but it had no sailings',
		})
	})

	it('expects no percentages on sailings that left or were cancelled', async () => {
		mockPages([departed], { 'TSA-SWB': [cancelled], 'SWB-TSA': [toLeave] })
		expect((await getConditions()).problems).toEqual({})

		mockPages([departed])
		expect((await getConditions()).problems).toEqual({})
	})

	it('notices when percentages are missing everywhere', async () => {
		mockPages([departed, { ...toLeave, overallPercent: '' }])
		expect(Object.keys((await getConditions()).problems)).toEqual([
			'Space left',
		])
	})
})
