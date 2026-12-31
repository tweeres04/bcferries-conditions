import { escape } from 'lodash'

type Feedback = {
	message: string
	email?: string
	page: string
	timestamp: string
}

/** Whoever sends feedback controls all of it, even the page, so escape everything */
export function feedbackHtml({ message, email, page, timestamp }: Feedback) {
	const safePage = escape(page)

	return `
			<h2>New Feedback Submission</h2>
			<p><strong>Message:</strong></p>
			<p>${escape(message).replace(/\n/g, '<br>')}</p>
			<hr>
			<p><strong>Submitted:</strong> ${timestamp}</p>
			<p><strong>From:</strong> ${escape(email) || 'Anonymous'}</p>
			<p><strong>Page:</strong> ${/^https?:\/\//.test(page) ? `<a href="${safePage}">${safePage}</a>` : safePage}</p>
		`
}
