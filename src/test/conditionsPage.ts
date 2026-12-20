// A minimal stand-in for a bcferries.com current-conditions page, using the
// same markup the scraper's selectors target. `changed` renames the row class,
// the way a site redesign would.
type Sailing = {
	time: string
	vessel: string
	percent: string
	full?: boolean
	tomorrow?: boolean
}

export function conditionsPage(sailings: Sailing[], { changed = false } = {}) {
	const rowClass = changed ? 'sailing-row-v2' : 'mobile-friendly-row'
	const rows = sailings
		.map(
			(s) => `
<tr class="${rowClass}">
	<td>
		<p class="mobile-paragraph"><span class="text-lowercase">${s.time}</span></p>
		<p class="mobile-paragraph"><a class="sailing-ferry-name">${s.vessel}</a></p>
		${s.tomorrow ? '<span class="next-day-sailing">Tomorrow</span>' : ''}
	</td>
	<td>
		<span class="cc-vessel-percent-full">${s.percent}</span>
		${s.full ? '<div class="percentage-full"><span class="font-size-22">FULL</span></div>' : ''}
		<a class="vehicle-info-link"><span class="pcnt">x</span><span class="pcnt">${s.percent}</span><span class="pcnt">x</span><span class="pcnt">${s.percent}</span></a>
	</td>
</tr>`,
		)
		.join('')
	return `<html><body><table>${rows}</table></body></html>`
}

export const typicalDay = [
	{ time: '3:00 pm', vessel: 'Spirit of British Columbia', percent: '42%' },
	{
		time: '5:00 pm',
		vessel: 'Queen of New Westminster',
		percent: 'FULL',
		full: true,
	},
]
