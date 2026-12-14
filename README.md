# Notebook Unwrapped

Your biro notebook, unwrapped.

A Nigerian trader snaps a page of her sales notebook, or sends a voice note in Pidgin, Hausa, Yoruba or English. AI reads it, she checks every line, and at the end she unwraps her whole year like Spotify Wrapped, in Pidgin or English, ready to share on WhatsApp Status.

**[Open the app](https://notebook-unwrapped.netlify.app)** · **[Unwrap the sample notebook](https://notebook-unwrapped.netlify.app/sample)** (no sign up, 30 seconds) · **[Ask the sample notebook](https://notebook-unwrapped.netlify.app/sample/ask)**

**[Watch the demo video](https://drive.google.com/file/d/1qN-TiI4Chr-Zd6pX3C4DQ_U51tlrihF6/view?usp=sharing)** (5 minutes, recorded on a phone on the live app)

https://github.com/user-attachments/assets/1147719c-298a-42d4-9711-109db6e3e9cc

![Five phone screens: the home page, the wrapped exercise book, the top seller podium, the share card and Ask your notebook](docs/screenshots/phones.png)

## The story behind this

Before I ever wrote a line of code, I kept books.

My father was a mechanic, and in front of his garage he ran a small spare parts shop. After school, the notebook was my job. Every part that left the shop went into it: the name, how many, how much. At the end of the day I added the column and he checked my total. Years later, after university, I did the same work for another man, as the record keeper in an automobile spare parts shop. Every part sold, every daily total, every report to my boss, written by hand in a notebook.

Those notebooks taught me something I only understood much later. They hold a whole year of somebody's hustle, every early morning, every good market day, every bad one. And nobody ever reads them back. The pages fill up, the notebook goes on a shelf, a new one starts, and the trader never sees what the year actually meant. Which item really carried the shop? Which day was the best day? How much truly entered, and how much went out?

Walk through any Nigerian market and you will see the same notebook in every shop. Biro, ruled lines, a red margin, numbers written fast between customers. Millions of traders keep their business this way, and they keep it on paper because paper works. It does not need data, it does not need a password, and it does not argue with you.

So when Netlify Unwrapped asked builders to make a year in review, I did not think about music or code commits. I thought about the woman selling rice and Maggi in Ipata market, here in Ilorin. Spotify unwraps your year in music. Nobody unwraps her year, and her year is the one that feeds a family.

I already work on this problem. I am building ShopPilot, a WhatsApp bookkeeping assistant for traders, because I believe the records traders already keep deserve to work for them. Notebook Unwrapped is the joyful side of that belief: it does not ask a trader to change anything. She keeps her notebook exactly as she always has. The app meets her there.

Two things had to be true for this to work, and they are the reason it is built the way it is. The reading had to understand real handwriting and real voices, "Maggi 1 ctn 9,500" scribbled on a page, or "Yau na sayar da maggi kwali daya" in a Hausa voice note. And the numbers had to be exactly right, every naira, because a trader will forgive a clumsy sentence but never a wrong total. That is why AI reads and writes the words, and the database does all the counting.

That is what Notebook Unwrapped is to me. The notebook I kept for my father, finally read back.

## What it does

- **Snap or speak.** Photograph a notebook page, or record a voice note in Pidgin, Hausa, Yoruba or English. A WhatsApp voice note works too. AI reads it into lines: item, quantity, amount, sale or expense.
- **Check every line.** Nothing is saved until the trader checks it. Every line can be fixed with a tap. If the page has a written total, the app compares it, and if the amounts look written in thousands ("350.000"), it offers to fix them all at once.
- **Unwrap the year.** Tap the exercise book, the gold ribbon slides off, and the story starts: a recharge card to scratch for total sales, a "guess your top seller" game with a podium, tally marks for the item sold most often, a price tag for the biggest sale, the busiest day, spending, what remained, and a trader personality. Soft highlife music plays, and item pictures float on the slides.
- **Share to WhatsApp Status.** The last slide draws a share card for Status, the place Nigerian traders actually share things.
- **Ask your notebook.** "Wetin I sell pass?" "How much I sell for Friday?" Answers come straight from the trader's own lines, with a note on exactly how they were counted.

## Try it in 30 seconds

You do not need a notebook of your own to try this.

1. Open **[the sample notebook](https://notebook-unwrapped.netlify.app/sample)**: Mama Bisi Provisions, 30 lines over 7 pages.
2. Tap the book, turn your sound on, scratch the card and guess her top seller.
3. Then **[ask her notebook](https://notebook-unwrapped.netlify.app/sample/ask)** anything.

To try reading a page, start your own notebook from the home page and add a photo of any handwritten sales list. On a laptop, you can drag the photo straight onto the notebook.

![The unwrap story on a desktop screen: the scratched notebook recharge card showing 519,100 naira](docs/screenshots/desktop-story.png)

## How it uses Netlify

Both Week 2 primitives carry the core of the app, and each does the job it is best at: **AI Gateway reads and writes words, Netlify Database counts money.**

| Primitive | Where | What it does |
|---|---|---|
| **AI Gateway** | Reading a page | Sends the photo or voice note to Gemini 3.5 Flash Lite and gets back compact structured lines, checked with zod. |
| **AI Gateway** | Writing the story | Writes the headline and line for each slide, from facts the database already counted. A guard throws away any caption that contains a number, so AI can never put a wrong figure in a trader's story. |
| **AI Gateway** | Ask your notebook | Only when our own Pidgin and English rules cannot tell what a question means, AI picks one call from a fixed menu. It never writes SQL. |
| **Netlify Database** | Every confirmed line | Notebooks, pages and lines, with money stored in kobo so naira never drift. |
| **Netlify Database** | The unwrap | Seven SQL queries count the year: total sales, top sellers, most often, biggest sale, busiest day, daily sales and spending. |
| **Netlify Database** | Ask your notebook | Six fixed, parameterised queries answer every question, and the answer says which one ran. |
| **Netlify Database** | Caching and limits | Stories are cached per language, so an unwrap is written once. A daily cap on AI calls lives in the database too, so the app can stay live and free. |

The full reasoning is in the [decision records](docs/decisions/), starting with [numbers from SQL, words from AI](docs/decisions/0003-numbers-from-sql-words-from-ai.md).

## Made for the phone in her hand

The people this is for run their business from a phone, usually an Android with a small screen and a data bundle that has to last the week. So the app was designed for that phone first, and only then for a laptop.

- **Designed at 360 pixels wide**, the width of the phones most Nigerian traders carry, and tested on a real phone throughout the build. The home page fits a 360 by 640 screen with no scrolling.
- **Light on data.** Photos are shrunk to 1,600 pixels on the phone before upload, voice notes are turned into small 16 kHz audio, and the app's files are cached on the phone for a year.
- **Thumb first.** Big buttons, choices that rise from the bottom of the screen, a save button always within reach, and a notebook that opens instantly from the phone's last copy while the server wakes up.
- **Her language.** Every screen uses plain words, and the story and the questions work in Pidgin as well as English.
- **Her notebook's look.** Ruled paper, a red margin and biro blue ink for everything that came from her own handwriting, with principles borrowed from the [Nigerian Design System](https://design.gov.ng).

On a laptop, every screen has its own desktop layout: the story plays as a card with arrow keys, Ask has a questions sidebar, and checking a page shows the photo right beside the lines. The phone layout did not move a pixel to make room for it.

![The home page on a desktop: the headline on the left, a handwritten page and its story card on the right, and three how it works cards below](docs/screenshots/desktop-home.png)

## Built for agents too

A trader's notebook should be useful to the tools around her, not locked in one app. Notebook Unwrapped has a small JSON API and an [`llms.txt`](https://notebook-unwrapped.netlify.app/llms.txt) that tells any AI agent how to use it: create a notebook, read a page, save checked lines, unwrap, and ask. The sample notebook is open to agents without a key:

```bash
curl -s https://notebook-unwrapped.netlify.app/api/notebooks/sample-mama-bisi/ask \
  -H 'content-type: application/json' \
  -d '{"question": "What sold the most?", "language": "english"}'
```

The answer includes the exact query that produced it, so an agent can check the work instead of trusting it.

![Ask your notebook on a desktop: a sidebar of questions, and answers counted from the notebook's own lines](docs/screenshots/desktop-ask.png)

## Built with care

- **The trader checks every line** before anything is saved. AI is a fast reader, not the final word.
- **No accounts and no stored media.** A notebook belongs to the phone that made it: a private key stays on the phone, and the server keeps only its hash. Photos and voice notes are read and thrown away. Only the confirmed lines are kept.
- **Careful with cost.** One page read costs about half a Netlify credit. Stories are cached, common questions are answered by rules with no AI at all, and a daily cap protects the app so it can stay free through December.
- **Tested.** 124 automated tests (Vitest, with a real Postgres engine through PGlite) cover reading, checking, money, the SQL, the story and Ask. Every screen was also checked in a browser at phone size and at four desktop sizes.
- **Documented like a real product.** [Architecture](docs/architecture.md), [design system](docs/design-system.md), eleven [decision records](docs/decisions/) and a day by day [build log](docs/log.md).

## Tech stack

- React 19, TypeScript, Vite and Tailwind CSS
- Netlify Functions, Netlify AI Gateway (Gemini 3.5 Flash Lite) and Netlify Database (Postgres with Drizzle)
- zod for every piece of data that crosses a boundary
- Vitest and PGlite for tests
- Web Audio for the music and canvas for the share card, so there are no heavy media files to download

## Getting started

```bash
git clone https://github.com/mudimurtala/notebook-unwrapped.git
cd notebook-unwrapped
npm install

npm run dev:mock   # the whole app with an in-memory database and stand-in AI: no keys, no cost
npm test           # 124 tests
npm run typecheck
```

To run it against a real Netlify Database and AI Gateway, link your own Netlify project with `netlify link`, run `netlify database init` and use `netlify dev`. AI Gateway works once the project has had one production deploy.

## Honest limitations

- **The daily AI cap is shared by everyone.** On a busy day, page reading can rest until tomorrow. The sample notebook and Ask keep working, because they need little or no AI.
- **A notebook lives on one phone.** There are no accounts, so clearing the browser or changing phones loses access to a notebook. Sharing a notebook between phones is a next step.
- **Reading is only as good as the photo.** Clear, flat photos read best. That is why every line is checked before saving.
- **Yoruba voice notes are supported but less tested** than Pidgin, Hausa and English.
- **On the free plan the database sleeps when idle**, so the very first open after a quiet spell takes a few seconds. The app shows the phone's last copy while it wakes.

## Acknowledgments

Built for Netlify Unwrapped 2026. Thank you to the traders whose notebooks shaped this, and to every market woman whose biro keeps a family's business going. The look borrows its principles from the Nigerian Design System by NITDA.

## License

MIT. See [LICENSE](LICENSE).
