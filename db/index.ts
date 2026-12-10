import { drizzle } from 'drizzle-orm/netlify-db'
import * as schema from './schema'

// Netlify injects the connection for the right branch (local, deploy preview or production).
export const db = drizzle({ schema })
export { schema }
