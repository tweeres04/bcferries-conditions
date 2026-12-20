// Visitors write the message and email, and the referer header is theirs to
// set, so none of it may reach the email's HTML unescaped.
export function escapeHtml(value: string) {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;')
}

export function buildFeedbackHtml({
	message,
	email,
	referer,
	timestamp,
}: {
	message: string
	email?: string
	referer: string
	timestamp: string
}) {
	const safeReferer = /^https?:\/\//i.test(referer) ? escapeHtml(referer) : ''
	const page = safeReferer
		? `<a href="${safeReferer}">${safeReferer}</a>`
		: escapeHtml(referer)
	return `
			<h2>New Feedback Submission</h2>
			<p><strong>Message:</strong></p>
			<p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
			<hr>
			<p><strong>Submitted:</strong> ${timestamp}</p>
			<p><strong>From:</strong> ${email ? escapeHtml(email) : 'Anonymous'}</p>
			<p><strong>Page:</strong> ${page}</p>
		`
}
