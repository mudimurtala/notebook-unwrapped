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
