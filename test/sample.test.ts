import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as repo from '../db/repo'
import { SAMPLE, sampleLines } from '../src/core/unwrap/sample'
import { buildStory } from '../src/core/unwrap/story'
import { testDb } from './db'

// The sample notebook judges and visitors can unwrap without spending AI credits.
// Its numbers come from the real SQL in db/repo.ts over the lines in src/core/unwrap/sample.ts, and its words from our templates.
// If the SQL or the templates change, this test fails until the file is rebuilt: UPDATE_SAMPLE=1 npx vitest run test/sample.test.ts

const FILE = join(import.meta.dirname, '..', 'public', 'sample', 'notebook.json')
async function buildSample() {
  const db = await testDb()
  const nb = await repo.createNotebook(db, { slug: SAMPLE.slug, shopName: SAMPLE.shopName, language: 'pidgin', ownerKeyHash: SAMPLE.ownerKeyHash })
  for (const lines of sampleLines()) {
    const p = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: null })
    await repo.replacePageEntries(db, nb.id, p.id, lines)
  }
  const facts = await repo.unwrapFacts(db, nb)
  return { shopName: nb.shopName, facts, stories: { pidgin: buildStory(facts, 'pidgin', null), english: buildStory(facts, 'english', null) } }
}

describe('sample notebook', () => {
  it('matches what the real SQL and templates produce', async () => {
    const sample = await buildSample()
    if (process.env.UPDATE_SAMPLE || !existsSync(FILE)) writeFileSync(FILE, JSON.stringify(sample, null, 2) + '\n')
    expect(JSON.parse(readFileSync(FILE, 'utf8'))).toEqual(sample)
    // A good demo: profit, a clear top seller, a regular item and a busy day all show up.
    expect(sample.stories.english.slides.map((s) => s.id)).toEqual(['opening', 'sales_total', 'top_item', 'most_often', 'biggest_sale', 'busiest_day', 'expenses', 'net', 'personality', 'closing'])
    expect(sample.facts.salesKobo).toBeGreaterThan(sample.facts.expensesKobo)
  })
})
