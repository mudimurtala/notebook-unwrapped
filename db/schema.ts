import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

// Money is always stored in kobo as integers (ADR 0002).

export const storyLanguage = pgEnum('story_language', ['pidgin', 'english'])
export const pageSource = pgEnum('page_source', ['photo', 'voice'])
export const pageStatus = pgEnum('page_status', ['reading', 'read', 'failed'])
export const entryKind = pgEnum('entry_kind', ['sale', 'expense'])
export const entryConfidence = pgEnum('entry_confidence', ['sure', 'unsure'])

export const notebooks = pgTable('notebooks', {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  shopName: text('shop_name').notNull(),
  ownerKeyHash: text('owner_key_hash').notNull(),
  language: storyLanguage().notNull().default('pidgin'),
  isPublic: boolean('is_public').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const pages = pgTable(
  'pages',
  {
    id: uuid().primaryKey().defaultRandom(),
    notebookId: uuid('notebook_id')
      .notNull()
      .references(() => notebooks.id, { onDelete: 'cascade' }),
    source: pageSource().notNull(),
    status: pageStatus().notNull().default('reading'),
    model: text(),
    error: text(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('pages_notebook_idx').on(t.notebookId)],
)

export const entries = pgTable(
  'entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    notebookId: uuid('notebook_id')
      .notNull()
      .references(() => notebooks.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id').references(() => pages.id, { onDelete: 'set null' }),
    entryDate: date('entry_date', { mode: 'string' }),
    item: text().notNull(),
    // Real number: pages carry quantities like 1/2 (0.5).
    qty: doublePrecision(),
    unit: text(),
    // Order of the line on its page, so saved pages read like the notebook.
    position: integer().notNull().default(0),
    unitPriceKobo: bigint('unit_price_kobo', { mode: 'number' }),
    amountKobo: bigint('amount_kobo', { mode: 'number' }).notNull(),
    kind: entryKind().notNull().default('sale'),
    confidence: entryConfidence().notNull().default('unsure'),
    confirmed: boolean().notNull().default(false),
    rawLine: text('raw_line'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('entries_notebook_date_idx').on(t.notebookId, t.entryDate)],
)

export const reviews = pgTable(
  'reviews',
  {
    id: uuid().primaryKey().defaultRandom(),
    notebookId: uuid('notebook_id')
      .notNull()
      .references(() => notebooks.id, { onDelete: 'cascade' }),
    factsJson: jsonb('facts_json').notNull(),
    storyJson: jsonb('story_json').notNull(),
    language: storyLanguage().notNull(),
    model: text(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('reviews_notebook_idx').on(t.notebookId)],
)

// One row per day: powers the daily cap on live AI calls (ADR 0007).
export const aiUsage = pgTable('ai_usage', {
  day: date({ mode: 'string' }).primaryKey(),
  calls: integer().notNull().default(0),
  estCredits: real('est_credits').notNull().default(0),
})
