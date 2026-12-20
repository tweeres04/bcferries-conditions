import { describe, it, expect } from 'vitest'
import { buildFeedbackHtml } from './feedbackEmail'

describe('buildFeedbackHtml', () => {
	it('escapes the visitor message, email and page', () => {
		const html = buildFeedbackHtml({
			message: '<img src=x onerror=alert(1)>\nsecond line',
			email: '"><script>x</script>@example.com',
			referer: 'https://example.com/?q="><b>',
			timestamp: '2026-12-20T00:00:00.000Z',
		})
		expect(html).not.toContain('<img')
		expect(html).not.toContain('<script')
		expect(html).not.toContain('"><b>')
		expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;<br>second line')
	})

	it('does not link a referer that is not a web address', () => {
		const html = buildFeedbackHtml({
			message: 'hello',
			referer: 'javascript:alert(1)',
			timestamp: 't',
		})
		expect(html).not.toContain('href=')
	})
})
