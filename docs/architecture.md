# Architecture

A React single page app talks to thin Netlify Functions. Functions call pure logic in `src/core`, Netlify Database (Postgres) and Netlify AI Gateway. Numbers are always computed by SQL; AI only reads pages and writes words.

Full plan with diagram: https://claude.ai/artifact/7irmpKWTAPeXW4fzh8MP1T

## Flow

0. `POST /api/notebooks` creates a notebook and returns an owner key once. The phone keeps it in localStorage and sends it as `x-owner-key`; the server stores only its SHA-256 hash. `GET` and `DELETE /api/notebooks/:slug` read or remove it.
1. Phone compresses a photo (about 1600px JPEG) or records a voice note.
2. `POST /api/notebooks/:slug/pages` (multipart, field `file`) checks the owner key and the daily AI cap, sends the media to Gemini 3.5 Flash Lite through AI Gateway with a strict JSON schema, checks the result with zod and returns draft lines. Only a `pages` row is stored (status `read` or `failed`); the media is discarded and no lines are saved yet.
2b. Before step 2 the phone shows the photo (turn, zoom, retake) or plays back the voice note; nothing is sent until the trader taps Read.
3. The trader checks and edits the drafts on the phone, then `PUT /api/notebooks/:slug/pages/:pageId/lines` saves them as confirmed entries (replacing any earlier save for that page). `DELETE /api/notebooks/:slug/pages/:pageId` removes a page and its lines.
4. `POST /api/notebooks/:slug/unwrap` runs SQL aggregates over confirmed entries, sends only those facts to the model to write slides in Pidgin and English, and saves the review.
5. `GET /api/notebooks/:slug/review` serves the public story with CDN cache headers.
6. `POST /api/notebooks/:slug/ask` answers questions by letting the model pick from fixed, parameterised queries.

Screens: `/` home, `/n/:slug` notebook, `/n/:slug/p/:pageId` one saved page (same component as the notebook, so no second download), `/n/:slug/unwrap` the year in review, `/sample` the sample notebook unwrapped from a static file, `/n/:slug/ask` and `/sample/ask` Ask your notebook (ADR 0011), `/lab` reading lab (404 in production).

Handlers live in `netlify/lib/api.ts` and take their dependencies (database, reader, clock, cap) as arguments, so tests run them against PGlite with a fake reader and `npm run dev:mock` runs them inside Vite. The files in `netlify/functions/` only wire them to paths.

## Data model

| Table | Key columns |
| --- | --- |
| `notebooks` | `id` uuid, `slug`, `shop_name`, `owner_key_hash`, `language`, `is_public`, `created_at` |
| `pages` | `id`, `notebook_id`, `source` (photo, voice), `status`, `model`, `created_at` |
| `entries` | `id`, `notebook_id`, `page_id`, `entry_date`, `item`, `qty` (real, for ½), `unit`, `position` (order on the page), `unit_price_kobo`, `amount_kobo`, `kind` (sale, expense), `confidence`, `confirmed` |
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
