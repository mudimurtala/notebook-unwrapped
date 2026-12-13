import { db } from '../../db/index'
import type { Db } from '../../db/repo'
import type { Deps } from './api'
import { geminiReader } from './read-page'
import { geminiWriter } from './write-story'

/** Live AI reads allowed per Lagos day across the app (ADR 0007). Override with NU_AI_DAILY_CAP. */
export const DEFAULT_DAILY_CAP = 25

export function liveDeps(): Deps {
  const cap = Number(process.env.NU_AI_DAILY_CAP)
  return {
    db: db as unknown as Db,
    read: geminiReader,
    write: geminiWriter,
    now: () => new Date(),
    dailyCap: Number.isInteger(cap) && cap >= 0 ? cap : DEFAULT_DAILY_CAP,
  }
}
