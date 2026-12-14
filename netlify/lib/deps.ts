import { db } from '../../db/index'
import type { Db } from '../../db/repo'
import type { Deps } from './api'
import { geminiReader } from './read-page'
import { geminiWriter } from './write-story'
import { geminiRouter } from './ask-router'

/**
 * Live AI calls allowed per Lagos day across the app (ADR 0007). Override with NU_AI_DAILY_CAP.
 * 8 keeps the worst day near 5 credits while the app stays live through Dec 31 on a shared team;
 * judges can use the sample notebook, which needs no AI.
 */
export const DEFAULT_DAILY_CAP = 8

export function liveDeps(): Deps {
  const cap = Number(process.env.NU_AI_DAILY_CAP)
  return {
    db: db as unknown as Db,
    read: geminiReader,
    write: geminiWriter,
    route: geminiRouter,
    now: () => new Date(),
    dailyCap: Number.isInteger(cap) && cap >= 0 ? cap : DEFAULT_DAILY_CAP,
  }
}
