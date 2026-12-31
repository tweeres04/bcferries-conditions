import { describe, expect, it } from 'vitest'
import { feedbackHtml } from './feedbackEmail'

const timestamp = '2026-12-31T20:00:00.000Z'

describe('feedbackHtml', () => {
	it('shows feedback as it was written', () => {
		const html = feedbackHtml({
			message: 'Love it!\nThanks',
			email: 'visitor@example.com',
			page: 'https://example.com/?route=SWB-TSA&day=friday',
			timestamp,
		})
		expect(html).toContain('<p>Love it!<br>Thanks</p>')
		expect(html).toContain('visitor@example.com')
		expect(html).toContain(
			'<a href="https://example.com/?route=SWB-TSA&amp;day=friday">'
		)
	})

	it('shows HTML from a visitor as text', () => {
		const html = feedbackHtml({
			message: '<img src="https://example.com/track.png">',
			email: '<b>me</b>',
			page: 'https://example.com/"><script>alert(1)</script>',
			timestamp,
		})
		expect(html).not.toMatch(/<(img|b|script)\b/)
		expect(html).toContain('&lt;img src=&quot;')
	})

	it('only links to web pages', () => {
		const page = 'javascript:alert(1)'
		expect(feedbackHtml({ message: 'Hi', page, timestamp })).not.toContain('<a')
		expect(
			feedbackHtml({ message: 'Hi', page: 'Unknown', timestamp })
		).toContain('Anonymous')
	})
})
