import { sql } from 'drizzle-orm'
import { entries } from '@/schema'

// Readings with a percentage, in order, for one sailing on one date
const sailing = sql`(
	partition by ${entries.route}, ${entries.date}, ${entries.time}, ${entries.overallPercent} is null
	order by ${entries.timestamp}
)`

/**
 * Whether a reading from `entries` wrongly says the sailing is full.
 *
 * BC Ferries sometimes marks a sailing full for one reading, often just as the
 * full sailing before it leaves. So a full reading is false when the ones before
 * and after it both have space. The latest reading has none after it, so it's
 * false when the one before had at least 30% left. In six weeks of data, no
 * sailing really filled that fast.
 *
 * It compares readings with each other, so filter on it outside the query that
 * selects it, and don't leave out any of the sailing's readings inside.
 */
export const isFalseFull = sql<boolean>`(
	${entries.full}
	and lag(${entries.full}) over ${sailing} is false
	and coalesce(
		not lead(${entries.full}) over ${sailing},
		lag(${entries.overallPercent}) over ${sailing} >= 30
	)
)`
