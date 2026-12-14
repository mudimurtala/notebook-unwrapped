# 0007 Credit budget, AI cap and caching

Date: 2026-12-10. Status: accepted.

## Context

The Netlify team runs on the free plan with 228.9 credits left until Dec 26 and also hosts client sites. Running out pauses every site.

## Decision

Cap the hackathon at 90 credits. Use a daily cap on live AI calls with fallback to the cached sample notebook. Serve public pages with CDN cache headers. Develop against the local database. Move the project to a paid Personal team if the balance reaches 80 before Dec 25.

## Consequences

Client sites stay safe. Some visitors may see the sample instead of a live read on busy days.

## Amendment, 2026-12-10

Measured in the reading lab: one `gemini-3.5-flash` read cost about 1.8 credits (about 2,000 input tokens, 200 output and 550 thinking tokens; thinking bills as output). Testing alone used about 44 credits. The plan's assumption of well under 1 credit a page was about ten times too low.

Changes:
- Default model for reading, stories and tools is `gemini-3.5-flash-lite` with minimal thinking (about 0.15 to 0.2 credits a call). `gemini-3.5-flash` is used only to re-read a page the default model was unsure about.
- The reading prompt was cut to roughly half its length, since it is paid for on every call.
- Every AI response logs tokens and an estimated credit cost (`estimateCredits` in `src/core/ai-models.ts`).
- Mudi chose to stay on the free plan. Remaining hackathon spend is planned at about 30 credits: two production deploys (30) plus AI kept under 8 through the daily cap and the cached sample notebook.

## Amendment, 2026-12-14: what the bill showed

Billing page read on Dec 14 (period Nov 26 to Dec 25): 160 credits used, 140 left. AI on Gemini 3.5 Flash 41.6 (all from the Dec 10 lab tests), Flash Lite 9.8 (every real read and unwrap since), production deploys 15 each. New: database compute 15 credits on Dec 13 alone, the day of long phone tests on the preview. The database bills about 10 credits per compute hour and sleeps after 5 idle minutes, so long test sessions keep it awake.

Decisions: the daily AI cap drops from 25 to 8 (worst day about 5 credits while the app stays live to Dec 31 on a team that also hosts client sites); judges have the sample notebook, which uses no AI and no database. Test in `npm run dev:mock` first and on the preview only for final checks. Two more production deploys at most before submission. If money allows, move to the Personal plan before judging.
