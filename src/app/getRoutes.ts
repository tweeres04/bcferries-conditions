import { gte, sql } from 'drizzle-orm'
import { getDb } from './getDb'
import { bcToday } from './bcToday'
import { entries } from '@/schema'

export function getRoutes() {
	const db = getDb()
	return db
		.selectDistinct({ route: entries.route })
		.from(entries)
		.where(gte(entries.date, sql`${bcToday} - interval '1 week'`))
		.orderBy(entries.route)
}
