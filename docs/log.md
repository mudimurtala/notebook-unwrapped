# Build log

Newest first. Each entry: date (Lagos time), what changed, why.

## 2026-12-14, the README story, and no paid deploy for docs

- README rewritten in the VeriRx format Mudi likes: the story behind this (keeping the books for his father's spare parts shop, then as a record keeper in another), what it does, try it in 30 seconds, a table of every place AI Gateway and Netlify Database are used, "Made for the phone in her hand" (mobile first), built for agents, built with care, getting started, honest limitations. Screenshots in `docs/screenshots/` are taken from the real app with the sample notebook.
- `netlify.toml` gets a build `ignore` rule: a push that only changes README.md, docs/, AGENTS.md, CLAUDE.md or LICENSE skips the build, so README updates after release (like adding the demo video) never cost a 15 credit production deploy. Checked on real git history: docs only skips, any app change (including public/llms.txt) still builds.
- Credits on Dec 14 evening: 113.7 of 300 left (deploys 75, AI 53.2, compute 47.3, bandwidth 6.7, web requests 4.1). Today's ~26 was mostly the database staying awake during long preview checks, about 2 was AI.

## 2026-12-14, unwrap fits any desktop screen, and a back arrow in the notebook

Mudi's laptop runs Windows at 150% scaling, so Chrome's page is about 1280 x 633. There the story card shrank with the window to about 327 x 545, shorter than any phone, and slide pictures ran into the words (the page stack, the podium, the spend bars) and the share card covered its buttons. Reproduced exactly with that size and pixel ratio.
- On a desktop the story card is now always laid out at 400 x 720, where every slide fits, and the whole card is scaled to fit the window (`--story-scale`, set from UnwrapScreen on resize). A short window shrinks the card evenly; nothing inside is squeezed. The arrows follow the scaled card.
- New browser test `overlap` measures every slide of the sample (Pidgin) and of a fresh notebook with big amounts (English): the picture must end above the words, nothing may leave the card, and the share card must sit above its buttons. The old layout fails it at 1280 x 633 (9 overlaps, matching the screenshots); the new one passes at 1024 x 600, 1024 x 768, 1280 x 633 @1.5, 1366 x 657, 1396 x 690 @1.375, 1440 x 900, 1536 x 759 @1.25, 1920 x 969 and 2560 x 1300.
- Notebook: a back arrow goes one step back. "‹ All notebooks" on the notebook, "‹ Back to notebook" while checking a photo (drops the photo) or the lines (asks "Discard this page?" first, so unsaved lines are never lost by accident). This shows on phones too; the arrow row keeps the old height, so nothing else on the phone moves. New test `back` covers it on a phone and a laptop.
- Desktop photo check now fits a 1280 x 800 screen without scrolling.

## 2026-12-14, desktop layouts, part 2 (unwrap and Ask)

Same rules as part 1: desktop only, phones unchanged (screenshots of every screen at 360px, day and night, match the ones from before the desktop work; only clock times differ).
- Unwrap: the exercise book is bigger, with a line saying to click it or press Enter and turn the sound on. The story becomes a card a little wider than a phone story, centred on a green stage with faint notebook ruling, so every slide, game and the share card keep their phone design. Big round arrows sit outside the card ("Back one slide", "Forward one slide"; named so they never clash with the tap areas), and a hint under the card shows the arrow keys and Esc, in the story's language. The arrow keys already worked; on a desktop nobody knew.
- Ask: a chat with a sidebar. The five questions stay in view on the left for the whole conversation (the swipe row is a phone pattern), with a note that every naira is counted with SQL and never guessed by AI. The conversation and the ask bar share the wide column, and on a first visit a dashed card points to the questions.
- New browser test `desk2` checks these at 1024, 1280, 1440 and 1920 wide: the card is centred and fully on screen, arrows sit outside it and move the story, the scratch card plays with a mouse, the share picture never covers its buttons, the Ask sidebar stays in view while chatting, and the ask bar lines up with the chat.

## 2026-12-14, desktop layouts, part 1 (home and notebook)

Judges will most likely open the app on a laptop, where every screen was a phone column in the middle of an empty desk. Phones stay exactly as they were: every desktop rule lives in `src/styles/desktop.css` inside a 1024px query, and anything added only for desktop has the `nu-desk` class, which is hidden below that width. Screenshots of every screen at 360px, in day and night, match the ones taken before the change pixel for pixel (only clock times differ).
- Sheets become centred dialogs with a close button.
- Home: the story on the left, a bigger before and after on the right, and three "how it works" cards under them that say where Netlify AI Gateway and Netlify Database come in. Fits 1024x768 to 1920x1080 with no scrolling.
- Notebook: a workspace with shop, totals and actions on the left and the pages on the right, plus a drop zone. A laptop has no camera to snap with, so a page photo or voice note can be dropped on the notebook (or clicked to choose); it goes to the same photo check as the sheet.
- Photo check: the photo large on the left, the buttons on the right.
- Checking lines: the page photo stays in view beside the lines while you scroll, so there is no zooming in and out to compare. Save bar is one row.
- A saved page: totals and page buttons in a side column, the ledger wide.
- New browser test `desk1` checks these at 1024, 1280, 1440 and 1920 wide, including a real drag and drop of a photo and a voice note.

## 2026-12-14, code cleanup before release

A full pass over the codebase for leftovers, with no change to what traders see.
- The reading lab (`/lab` page and `/api/lab/read`) is gone. It did its job on Dec 10 (results are in ADR 0007 and 0009), but it still shipped in every phone's download and, on deploy previews, could call the AI with no daily cap. The app is about 6 kB lighter. `AI_MODELS.strong` went with it, since only the lab used it.
- `/api/health?ai=1` no longer calls the AI in production, so nobody outside can spend credits through the health check. It still does on deploy previews.
- Removed CSS from earlier designs that nothing uses any more (the old story slide, share card, sample banner, fold-down page card, and unused field states), and one unused type.
- The slide rules (which slides are games, which item pictures float) moved from the visuals file to `src/core/unwrap/slides.ts` as plain functions with tests. The unwrap keeps its sound player and year in state instead of reading refs during render. Lint is down to three notes, all the usual "load data when the screen opens" effect.
- The mock reader now picks its test page from the photo (upright gives the shopping list, sideways gives the page in thousands) instead of taking turns, so browser tests give the same result whatever ran before.
- Version 1.0.0.

## 2026-12-14, add-a-page feels quick on a new phone

Mudi noticed the add-page options felt slow the first time in a fresh browser.
- The four options run none of our code when tapped: three open the phone's own camera or file picker, and the fourth asks for the microphone. A first-time pause there is the phone (camera app starting, permission prompt), and it goes away after the first use.
- What we did own: after a photo or voice note was picked, we shrank it (photo to 1600 px, audio to 16 kHz) with the sheet still open and nothing changing on screen, about 0.85 s for a 12 MP photo or a 60 s WhatsApp note in a test browser, longer on a budget phone. Now the sheet closes at once and the screen says "Getting your photo ready…" or "Getting your voice note ready…" (shown within 0.1 s).
- Record voice note says "Opening the microphone…" and ignores a second tap while the phone asks for permission.
- If a file can't be opened, the trader is back on the notebook with the error, not stuck on the message.

## 2026-12-14, polish before release

Mudi spotted text meant for builders, not traders, and a slow first open.
- The "N free reads left today" count is gone (the cap is shared by the whole app, so a per-trader count misled). A trader only sees a message when page reading is resting for the day. The preview says photos and voice notes are read, then deleted.
- Answers no longer say "No AI needed" or "AI helped read the question"; the 🧮 line on how the number was counted stays. The API still returns `source` for judges and agents.
- Ask: on first visit every question is a full-width card (no swipe to discover); after the first answer they become a row that fades at the edge with "Swipe for more ›".
- Opening is instant: the phone keeps the last copy of each notebook and shows it at once while the server refreshes it (the database sleeps when idle and takes seconds to wake). A new notebook opens from what the create call returned. With a 4 s wake simulated (`NU_MOCK_SLOW_GET=4000 npm run dev:mock`), a new notebook showed in 0.03 s and a saved one in 0.01 s.

## 2026-12-14, a first screen that shows, and a kraft desk

Mudi asked for a more captivating first screen that fits without scrolling, sample buttons people notice, a shop name field that stands out, and a light mode where the background is not the same white as the notebook pages. Research (2026 onboarding write-ups, Nigerian fintech UX reviews) pointed to a value preview on the first screen and to keeping it uncluttered. Three concepts were mocked at his phone's real visible area (360 x 640 with Chrome's bars); he chose B, "Before and after", the exercise book label sheet and the kraft desk.
- Home: a handwritten page ("Rice 1 bag 78,000…", one line highlighted as if being read) beside the unwrap story it becomes, "Your biro notebook, unwrapped.", one main button and two equal sample buttons. The demo is drawn at 324 x 300 and scaled to the space left, so it fits 360 x 560 up to tall phones with no scroll. Returning traders get their notebooks as a row of cards. A day and night switch, remembered on the phone.
- Start sheet: the shop name is written on an exercise book label (red margin, biro handwriting, greyed example), language cards with a sample phrase each, "Open my notebook".
- Day theme paper is now kraft (#eadfca) with a faint fibre grain, and warmer page shadows, so white pages stand out on every screen.
- Caught before hand-over: the demo text rendered at 0px because container query units did not apply to text inside the absolutely placed cards in this Chromium (switched to a fixed drawing scaled by a ResizeObserver); the bottom sheet stole focus from the name field (it now keeps focus that is already inside it). Browser test checks no scroll at 360 x 640, 360 x 560 and 390 x 844 in both themes, the sheet, a returning trader, the sample buttons and the theme switch.

## 2026-12-14, Day 3: Ask your notebook, llms.txt, cache headers

- Ask your notebook (ADR 0011): six fixed SQL queries, our own Pidgin and English rules first, Flash Lite only to pick a call from the menu when the rules are unsure. `POST /api/notebooks/:slug/ask`. Screen at `/n/:slug/ask` (from the notebook) and `/sample/ask` (from the home screen and the sample unwrap's last slide): tappable questions, chat bubbles, answer cards on notebook paper with the big number in biro blue, item pictures and a "how I counted" line.
- Sample notebook seeded into the database on first ask, read-only, created by one request only.
- `public/llms.txt` describes the app and the API for agents, with a curl example on the sample. Cache headers: hashed assets immutable for a year, the sample file for an hour (not the SPA pages, so a deploy is never hidden).
- Tests: 118. New: 23 question phrasings, date and item matching, answer wording, every ask query against real migrations, injection as an item, sample access without a key, privacy of real notebooks, AI fallback and the cap, menu-only parsing of model output. Playwright: sample ask from the home screen, five typed questions, an unknown one, English, ask from the unwrap's last slide, a real notebook, another phone refused.
- Caught before hand-over: the newest answer scrolled behind the ask bar; the header title was cut off by the language toggle.

## 2026-12-14, item pictures and sound

Mudi asked for more of the feel of YouTube Recap and Spotify Wrapped: pictures of the items, and gentle sound.
- Item pictures: `src/core/unwrap/icons.ts` maps item names to emoji (no download, no AI, offline) with about 70 rules for Nigerian market goods, gadgets, auto parts and shop costs, and a basket or money-with-wings fallback. Tests cover every item on the real test pages and words hiding inside longer ones ("Ipata" is not pepper, "Speaker" is not Peak milk, "Jerican for oil" is a jerrican). Pictures sit on the quiz options, the podium, the tally, the price tag, the expense bars and the share card, and float as stickers in the corners of the simpler slides.
- Sound: `src/features/unwrap/sound.ts` makes everything with the Web Audio API, no files. A quiet highlife-style loop at 100 bpm (bass on one and the "and" of two, a kalimba-like line, a shaker) moves through I, vi, IV, V as the slides change; a whoosh and chord when the ribbon comes off, scratch ticks, a rising arpeggio on the reveal, a happy or soft answer for the quiz. Starts on the unwrap tap (phones need a tap first), pauses when the tab is hidden, stops when the unwrap closes, mute remembered on the phone. Rendered offline for 30 s and measured: peak 0.45, no clipping, steady level.
- Bug caught by the browser test: the new sound button made the story's grid column wider than the screen, and focusing a button scrolled the whole story sideways. The column is now pinned to the screen width and the story clips overflow; the test tries to scroll it sideways on every slide.

## 2026-12-14, unwrap made playful; credits checked

Mudi found the unwrap good but plain next to Spotify Wrapped and YouTube Recap, with the top half of every slide empty, and the slides turned light green in his phone's dark mode. Research (Spotify Wrapped 2026, YouTube Recap, Deezer, Amazon Music, Apple Replay): every card is a picture, and the best moments are games (YouTube's scratch-off trivia, Spotify's trading cards and receipts). He chose three of four ideas:
- Scratch card: total sales under silver foil on a gold "Notebook recharge" card, like a recharge card; scratch with a finger (from anywhere on the card) or tap "Scratch am for me", then the naira counts up.
- Guess your top seller: three of the trader's own items; after the guess, a podium of the top three. The headline that gives the answer away waits until the guess.
- A picture on every slide from SQL numbers: a dealt stack of pages, tally marks the way traders count, a swinging price tag for the biggest sale, sales per day with the busiest in gold (new `dailySales` aggregate), bars for where the money went, money in against money out, and a turning sunburst behind the personality stamp.
- Game slides do not move on by themselves until played. The story keeps its deep green and gold in Night market. The gold strip at the top right (it sat behind the language toggle) is gone.
- Two bugs caught by the finger-scratch browser test before hand-over: the tap areas sat above the card, and a stroke starting on the tilted card's edge never reached the foil.
- Credits: 140 of 300 left (ADR 0007 amendment). Daily AI cap now 8.

## 2026-12-13, Day 2: the unwrap

- Facts by SQL on Netlify Database (`unwrapFacts`, six aggregates, tested against real migrations in PGlite). Story plan, figures and the trader personality in `src/core/unwrap` (ADR 0010). Words from Flash Lite, any caption with a digit replaced by our template; templates in Pidgin and English so the unwrap works with no AI at all.
- `POST /api/notebooks/:slug/unwrap` with the daily cap and a per-language cache in `reviews`. A test caught the cache never hitting (jsonb reorders keys); `factsKey` now sorts keys.
- Screens: "Unwrap my notebook" (gold, the only gold button) on the notebook once a page is saved. `/n/:slug/unwrap` shows an exercise book tied with a gold ribbon; tap and the ribbon slides off and the cover opens (the app's one orchestrated motion, skipped under reduced motion). Then full screen story slides: progress bars, tap right or left, hold to pause, auto advance off under reduced motion, Pidgin and English toggle on any slide. Last slide: a 1080 x 1920 share card drawn on canvas, shared through the phone's share sheet (WhatsApp Status) or saved where file sharing is missing.
- Sample notebook for judges at `/sample` and from "See it first" on the home screen: Mama Bisi Provisions, 30 lines over 7 pages, generated through the real SQL by `test/sample.test.ts`.
- Tests: 76 unit and integration. Playwright at 360px: sample unwrap through all ten slides, back, language switch mid-story, share card size and download, auto advance, a real notebook unwrapped in the language chosen at creation, reduced motion. Screens checked with the real fonts.
- To watch: the client bundle is 110 kB gzipped, much of it zod pulled in by small helpers. Trim on Day 4 if time allows.

## 2026-12-13, pages on their own screen, menus, faster tests

Mudi's second phone test: the preview, compact rows and thousands fix all worked (page 2 re-read came back in thousands with one line to check). Two more requests, both done:
- Opening a page no longer drops it down inside the notebook (a 50-line page would mean a long scroll again). Each page opens on its own screen at `/n/:slug/p/:pageId`, like opening a chat: sticky top bar with back and options, page totals, Sales and Expenses headings pinned while scrolling, and previous and next page buttons. The phone's back button returns to the notebook at the same scroll spot (the router now remembers scroll per screen). Saved pages are one two-line row each: page and amount, then kind, line count and time.
- "Delete this notebook" left the bottom of the screen for a ⋯ menu in the notebook header; "Delete page" lives in the page screen's ⋯ menu. Both still confirm.
- Tests: on Mudi's laptop the first database test timed out in setup (PGlite took 18 s to start, the limit was 10 s) and the suite took 77 s. Each test file now starts PGlite once and empties it between tests, and `vitest.config.ts` allows 60 s for setup. The suite runs in about 6 s here.

## 2026-12-13, phone test fixes: preview, compact pages, thousands

Mudi tested Day 1 on the deploy preview with two real pages (0.57 credits a read, team balance 156). Three findings, all fixed:
- No pause between the camera and the AI. Now a photo goes to "Check your photo" first: turn it left or right (the turned image is what gets read), zoom full screen, retake, then "Read this page". Voice notes get a play-back step. A failed read keeps the photo on screen so it does not need snapping again. This also stops paying for blurred or sideways photos.
- Too much scrolling. Every line took two ruled rows because Sale or Expense sat under each item. New `Ledger` component: one 44px ruled line per entry, grouped under Sales and Expenses with subtotals, unsure lines marked with a pencil "?" in the margin. The review screen has a sticky bar with the page total check and Save, and the photo is a thumbnail that opens full screen. Saved pages fold into cards, newest first, open one at a time, each with Delete page (new `DELETE /api/notebooks/:slug/pages/:pageId`).
- An expenditure page written in thousands ("#350.000") was read as ₦350 and totalled ₦2,104 instead of ₦2,104,000. Cause: our own prompt said "#107.50 is 107.5". The prompt now explains the dot-thousands habit. As a deterministic safety net, `looksLikeThousands` spots pages whose amounts are implausibly small and the review offers "Multiply all by 1,000".
- Tests: 58 (thousands check, page deletion, Lagos dates). Playwright at 360px covers preview, turn, zoom, retake, compact review, fixing Garri, the thousands fix, folded cards, delete page, voice preview, discard confirm.
- Design system artifact still shows the older two-row EntryRow; to update with Ledger, page rows, TopBar, ActionBar and the photo preview.

## 2026-12-13, Day 1: the capture flow

- Check read of the 22-line page after the money-fields fix: all 22 amounts read, 0 lines to check, ₦66,850, 0.66 credits. Open item closed.
- API: create, open and delete a notebook; read a page (photo or voice) into draft lines; save the checked lines. Owner key in localStorage, only its hash on the server (ADR 0005). Daily cap of 25 AI reads (`NU_AI_DAILY_CAP` to change), reserved atomically in `ai_usage` before the AI call; failed reads still count. Uploads over 4.5 MB or of the wrong type are refused before any AI is spent.
- Schema: `entries` gains `unit`, `position` and a real-number `qty` (pages write ½). One migration, `entry_unit_qty_position`.
- Screens: home (your notebooks, start a notebook), notebook (totals, add a page sheet with snap, choose, record and upload a WhatsApp voice note), review (tap a line to fix it, add or remove lines, check against the totals written on the page), delete with a confirm sheet. Pidgin and English story language is chosen at creation.
- Testing: PGlite runs the real migrations in tests. 52 tests across core, repo and API handlers. `npm run dev:mock` runs the whole app with a stand-in AI for free. A Playwright run at 360px went through create, photo read, fixing the Garri misread (total then matches ₦124,500), save, voice note, reload, another phone refused, night theme, no sideways scroll, delete. It caught two bugs, both fixed: the line editor overflowed at 360px, and saved lines came back in random order (fixed with `position`).

## 2026-12-10, money fields required

- Check read after ADR 0009: 0.53 credits (923 output tokens, as estimated) but every amount was missing on the 22-line page. Cause: `price` and `amount` were optional in the wire schema. Now both are required with null allowed, renamed `amt` to `amount`, and the prompt says every line must carry them. ADR 0009 amended, 2 new tests (25 in total).

## 2026-12-10, Flash Lite results and compact output

- Flash Lite with minimal thinking was as accurate as Flash on the re-test. Daily Sales: 5 lines, ₦28,900, total matches, 0.46 credits. Numbered list (22 lines): all correct, ₦72,350, 1.09 credits. Hausa voice note: correct, 0.17 credits.
- Shopping list: 21 lines read, sum ₦133,500 against written totals 124,500 and 134,000. The gap is exactly ₦9,000: Garri was read as 19,000 instead of 10,000. Our own total check flagged it as "Total matches: no", which is exactly why numbers are verified in code (ADR 0003).
- Long pages still cost about 1 credit because output tokens dominate. Added a compact wire format for model output (ADR 0009): about 57% smaller, estimated 0.5 credits for a 22-line page.
- Stopped flagging half portions where the price written is already for the half ("1/2  250  250").
- Team balance 163.1 (hackathon spend about 66). Broad lab testing stops here; real reads are now test fixtures in `src/core/extract/schema.test.ts`. 23 tests.

## 2026-12-10, lab results and going lean

- Lab results on the preview: every photo read correctly with Flash; Flash Lite was faster. Pidgin voice note read perfectly. A Hausa WhatsApp voice note ("Yau na sayar da maggi kwali daya akan dubu tara da dari biyar") became Maggi x1 carton, ₦9,500, correct.
- Bug: the shopping list has two written totals (circled 124,500 and "spent 134,000"), and the schema allowed one, so results varied. Now `writtenTotalsNaira` is a list and the check passes when our sum matches any of them.
- Cost: AI testing used about 44 credits. One Flash call is about 1.8 credits. Switched the default to Flash Lite with minimal thinking, halved the prompt, and added a per-call credit estimate shown in the lab. ADR 0007 amended. Team balance 168.5; Mudi chose to stay on the free plan.

## 2026-12-10, reading lab

- Studied 14 real notebook photos (sales lists, expenditure pages, stock sheets, price lists, a shopping list with a circled total, an accounting exercise, a US grocery list, a 1926 ledger). What they taught us, now built into `src/core/extract/prompt.ts`:
  - Naira is written as #, N, ₦ or =N=; old pages carry kobo after a dot or dash (#107.50).
  - Circled or numbered markers are line numbers, not quantities. Quantities often sit inside the item (Rice (1bag), Indomitable 3, Biscuit 1dozen).
  - Pages can be sales, expenses, stock counts, price lists or shopping lists, and some are not ledgers at all, so the model classifies each page and its currency.
  - Totals, day close and circled totals must not be counted as items; they become a check against our own sum.
  - Writers make arithmetic slips (2 x 5,300 written as 10,000) and write two prices on one line; those lines are marked unsure for the trader to check.
- `src/core/extract/`: zod schema (also sent to Gemini as a JSON schema), the prompt, and `checkReading`, which converts to kobo, recomputes amounts, flags mismatches and compares with the written total. 6 new tests (13 in total).
- `POST /api/lab/read` (returns 404 in production) and a `/lab` page: snap or upload a photo, record a voice note, or upload one (WhatsApp .opus works). Photos are resized to 1600px JPEG and audio converted to 16 kHz mono WAV in the browser before upload.

## 2026-12-10, production deploy 1

- GitHub linked to Netlify. Production deploy 1 (15 credits, balance 214): database provisioned, `init_schema` applied, `/api/health` live with `"database":"ok"` and `"aiGatewayConfigured":true`.
- The first AI call failed: `gemini-flash-lite-latest` is in the Gateway list but Google returned 404 for the alias. Moved every model id into `src/core/ai-models.ts` with exact ids (`gemini-3.5-flash-lite` fast, `gemini-3.5-flash` main). The health check now takes `&model=` from an allow list so models can be compared on a free deploy preview instead of a 15 credit production deploy.
- Branch deploys off, deploy previews on. AI features enabled for the team.

## 2026-12-10

- Netlify project `notebook-unwrapped` created with the CLI (no deploy yet, 0 credits) and linked locally. Netlify CLI 27.25.0.
- Netlify Database set up with Drizzle. Removed the CLI's sample `planets` schema and migrations before any deploy, so production never sees them.
- Real schema in `db/schema.ts`: `notebooks`, `pages`, `entries`, `reviews`, `ai_usage`, with enums for language, page source and status, entry kind and confidence. Money in kobo (ADR 0002). First migration `init_schema` generated by drizzle-kit.
- `GET /api/health` checks the database; `?ai=1` adds one tiny Gemini Flash Lite call through AI Gateway.
- `src/core/money.ts` with tests (`npm test`, 5 passing). `npm run typecheck` now also checks `db/` and `netlify/functions/`.
- Note: the CLI installed `drizzle-orm` and `drizzle-kit` 1.0.0-beta.22, which npm marks as superseded by the 1.0 release candidate. Kept on purpose for now because it is what the Netlify CLI chose for the `netlify-db` adapter.

## 2026-12-10 (earlier)

- Repo created. Vite + React + TypeScript scaffold with Tailwind CSS v4.
- Added AGENTS.md, CLAUDE.md, README, MIT licence, architecture doc, ADRs 0001 to 0008.
- Design system mirrored into `src/styles/` (tokens and `nu-` components) and `docs/design-system.md`. Home screen shows the empty notebook state.

## Open items

- [x] Netlify CLI 26+, link the project, `netlify database init`, Drizzle schema and first migration
- [x] Connect GitHub, set deploy previews on and branch deploys off, production deploy 1 to provision the database and activate AI Gateway
- [ ] Consider moving Drizzle to the 1.0 release candidate after the hackathon
- [x] AI test in `/lab` on the deploy preview (photos, Pidgin and Hausa voice notes)
- [x] Re-test on Flash Lite with minimal thinking (accurate; voice 0.17 credits, long pages about 1 credit before ADR 0009)
- [x] One check read of the 22-line page after ADR 0009 to confirm the lower cost (0.66 credits, all amounts)
- [x] Daily cap on live AI calls in production (`ai_usage`) before the public reading flow ships
- [x] Confirm the `/*` SPA redirect does not shadow `/api/*` function paths (health check works on the preview)
- [ ] Collect sample notebook pages with permission
