# 0007 Credit budget, AI cap and caching

Date: 2026-12-10. Status: accepted.

## Context

The Netlify team runs on the free plan with 228.9 credits left until Dec 26 and also hosts client sites. Running out pauses every site.

## Decision

Cap the hackathon at 90 credits. Use a daily cap on live AI calls with fallback to the cached sample notebook. Serve public pages with CDN cache headers. Develop against the local database. Move the project to a paid Personal team if the balance reaches 80 before Dec 25.

## Consequences

Client sites stay safe. Some visitors may see the sample instead of a live read on busy days.
