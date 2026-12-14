# 0011 Ask your notebook: fixed queries, rules first, AI only to pick from a menu

Date: 2026-12-14. Status: accepted. Builds on 0003 and 0007.

## Context

Traders want to ask their notebook plain questions ("Wetin I sell pass?", "How much I spend on transport?"). Letting a model write SQL would risk wrong numbers, data from other notebooks and injection, and every question would cost AI credits.

## Decision

- Six fixed queries in `db/repo.ts runAsk`: total, top_items, item, best_day, days, profit. A question only fills in kind, item and dates, which reach Postgres as bound values. A test sends an injection string as an item and gets zero lines.
- `src/core/ask/route.ts` reads common questions with our own rules, in Pidgin and English: day words (today, yesterday, Friday, this week, last week, 4 Dec, December 4th), and items matched against the trader's own item names, ignoring words such as "shop", "market" and month names that sit inside item names. Every suggested question is understood by the rules, so tapping one never uses AI.
- Only when the rules are unsure, Flash Lite picks one call from the menu (zod-validated; an item must be one of the trader's own, or the call becomes unknown). It never sees lines or numbers. It counts against the daily AI cap; over the cap the answer says it did not understand and shows questions to tap.
- Answers are our own Pidgin and English templates around the SQL result, with the item pictures and a line on how it was counted ("I add expenses of Transport for the whole notebook. No AI needed.").
- The sample notebook is seeded into the database on first use, read-only (its owner hash matches no key), so anyone can ask it without making a notebook.

## Consequences

Most questions cost nothing and answer instantly; answers can always be traced to one query. Questions outside the six shapes are declined rather than guessed. New shapes need a new query and rules, which keeps the menu honest.
