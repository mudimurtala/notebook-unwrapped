# Notebook Unwrapped

Snap your sales notebook. Get your year unwrapped.

Notebook Unwrapped reads a Nigerian trader's handwritten sales notebook, from photos or voice notes, and turns it into a Wrapped-style year in review in Pidgin or English.

> Work in progress for Netlify Unwrapped 2026. The full story, demo video and live link arrive before Dec 14.

## How it works

1. Snap a notebook page or record a voice note.
2. AI reads the page into sales lines through **Netlify AI Gateway**.
3. The trader checks and confirms each line, stored in **Netlify Database**.
4. Tap Unwrap: every number is computed with SQL, and AI writes the story around those facts.
5. Share a card to WhatsApp Status.

## Stack

React, TypeScript, Vite, Tailwind CSS, Netlify Functions, Netlify Database (Postgres with Drizzle), Netlify AI Gateway, zod, Vitest.

## Run locally

```bash
npm install
netlify dev
```

## Docs

- [Architecture](docs/architecture.md)
- [Design system](docs/design-system.md)
- [Decisions](docs/decisions/)
- [Build log](docs/log.md)

## License

MIT. See [LICENSE](LICENSE).
