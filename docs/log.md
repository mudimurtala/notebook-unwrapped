# Build log

Newest first. Each entry: date (Lagos time), what changed, why.

## 2026-12-10

- Repo created. Vite + React + TypeScript scaffold with Tailwind CSS v4.
- Added AGENTS.md, CLAUDE.md, README, MIT licence, architecture doc, ADRs 0001 to 0008.
- Design system mirrored into `src/styles/` (tokens and `nu-` components) and `docs/design-system.md`. Home screen shows the empty notebook state.

## Open items

- [ ] Netlify CLI 26+, link the project, `netlify database init`, Drizzle schema and first migration
- [ ] Production deploy 1 (skeleton) to activate AI Gateway
- [ ] AI test: 3 notebook photos and 2 voice notes through Gemini Flash; record accuracy and credit cost
- [ ] Confirm the `/*` SPA redirect does not shadow `/api/*` function paths
- [ ] Collect sample notebook pages with permission
