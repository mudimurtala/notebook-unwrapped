# Architecture

A React single page app talks to thin Netlify Functions. Functions call pure logic in `src/core`, Netlify Database (Postgres) and Netlify AI Gateway. Numbers are always computed by SQL; AI only reads pages and writes words.

Full plan with diagram: https://claude.ai/artifact/7irmpKWTAPeXW4fzh8MP1T

## Flow

1. Phone compresses a photo (about 1600px JPEG) or records a voice note.
2. `POST /api/notebooks/:slug/pages` sends it to Gemini Flash through AI Gateway with a strict JSON schema. The result is checked with zod and saved as draft entries. The media is discarded.
3. The trader confirms or edits lines (`PATCH /api/notebooks/:slug/entries`).
4. `POST /api/notebooks/:slug/unwrap` runs SQL aggregates over confirmed entries, sends only those facts to the model to write slides in Pidgin and English, and saves the review.
5. `GET /api/notebooks/:slug/review` serves the public story with CDN cache headers.
6. `POST /api/notebooks/:slug/ask` answers questions by letting the model pick from fixed, parameterised queries.

## Data model

| Table | Key columns |
| --- | --- |
| `notebooks` | `id` uuid, `slug`, `shop_name`, `owner_key_hash`, `language`, `is_public`, `created_at` |
| `pages` | `id`, `notebook_id`, `source` (photo, voice), `status`, `model`, `created_at` |
| `entries` | `id`, `notebook_id`, `page_id`, `entry_date`, `item`, `qty`, `unit_price_kobo`, `amount_kobo`, `kind` (sale, expense), `confidence`, `confirmed` |
| `reviews` | `id`, `notebook_id`, `facts_json`, `story_json`, `language`, `model`, `created_at` |
| `ai_usage` | `day`, `calls`, `est_credits` |

## AI routing

| Job | Model |
| --- | --- |
| Read a photo or voice note into lines | `gemini-3.5-flash-lite`, minimal thinking |
| Re-read a page with many unsure lines | `gemini-3.5-flash` |
| Write the story | `gemini-3.5-flash-lite` |
| Ask your notebook | `gemini-3.5-flash-lite` with tool calling |
| Health check | `gemini-3.1-flash-lite` |

All ids and prices live in `src/core/ai-models.ts`. See ADR 0007 for measured costs.

## Cost controls

Budget 90 credits in total: 3 production deploys (45), AI about 20, database about 20, other 5. Develop against the local database from `netlify dev`. Cache public pages at the CDN. Serve the sample notebook as static JSON. Daily cap on live AI calls stored in `ai_usage`.
