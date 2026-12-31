import { sql } from 'drizzle-orm'

/** Today's date in BC. The database runs in UTC, so its current_date is already tomorrow from 5 PM here. */
export const todayInBc = sql`(now() at time zone 'America/Vancouver')::date`
