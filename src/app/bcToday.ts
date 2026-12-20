import { sql } from 'drizzle-orm'

/**
 * Today's date in British Columbia, as a SQL expression.
 *
 * Use this instead of `current_date`. The database session runs in UTC, so
 * `current_date` rolls over to tomorrow at 4-5 pm Pacific, and today's partial
 * day would then count as a finished "last <weekday>" in the stats. Changing the
 * session time zone instead isn't safe: `timestamp` columns are stored as UTC
 * and existing queries convert them assuming that.
 */
export const bcToday = sql.raw(`(now() at time zone 'America/Vancouver')::date`)
