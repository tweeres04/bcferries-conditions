// Shown on every page while the scraper is off (see cron/crontab).
// Remove it from layout.tsx once new data is coming in again.
export default function DataPausedNotice() {
	return (
		<div className="container mx-auto px-2 pb-4">
			<p className="rounded-md bg-amber-100 p-4 text-sm">
				I can&apos;t get new data from BC Ferries right now. Everything here is
				based on past sailings and isn&apos;t being updated.
			</p>
		</div>
	)
}
