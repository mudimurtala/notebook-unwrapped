# Design system

The live design system with previews of every component: https://claude.ai/artifact/ShKjfxBWG4fKSq5DPo58Mt

Code mirrors: `src/styles/tokens.css` (tokens) and `src/styles/components.css` (`nu-` component classes). Read this file before building or changing any screen.

Notebook Unwrapped turns a trader's handwritten sales notebook into a year in review. Every screen is a page of a Nigerian exercise book: ruled lines, a red margin, numbers in biro blue. Build every screen from these rules before writing any new style.

## Principles

1. **Phone first, 360px first.** Design at 360px wide, then widen. Desktop shows the same notebook column, centred, at most `column-max` wide.
2. **Light on data.** Keep each page under 700 KB on first load and readable within 3 seconds on 3G. Compress photos in the browser before upload. Two font families, few weights.
3. **Plain words.** Say what happens, in Pidgin or English, the way a trader talks. One idea per sentence.
4. **Ink means the notebook.** Anything the AI read from the trader's notebook is set in the Ink type styles and `ink` colour. Interface words stay in the sans. A trader can always tell their own writing from the app's.
5. **Numbers come from the ledger.** Show only figures computed from confirmed entries. Never decorate with made-up stats.
6. **One gift moment.** Gold and the big motion are saved for Unwrap. Everything else stays calm.
7. **Everyone can use it.** WCAG 2.2 AA: 4.5:1 text contrast in both themes, 48px touch targets, full keyboard and screen reader support, reduced motion respected.

These principles borrow from the Nigerian Design System (design.gov.ng): small screens, slow networks, plain language and accessibility first.

## Voice and words

- Talk like a helpful apprentice: warm, short, a little playful in the story, never silly about money.
- Sentence case everywhere. No all caps, no emoji in the interface, no arrows on buttons.
- Buttons are verbs that say what happens: Snap a page, Record voice note, Save lines, Unwrap my year. The toast repeats the verb: Page read.
- Errors say what went wrong and what to do, without apology: "We couldn't read this page. Retake it in better light."
- Pidgin is the default story voice; English is one tap away. Write both, never machine-translate one from the other at runtime without the reviewed examples below.

| Moment | Pidgin | English |
| --- | --- | --- |
| Total for the year | Money wey pass your hand this year | Money that passed through your hands this year |
| Best month | December na your best month. Customers no gree rest! | December was your best month. Customers kept coming. |
| Top item | Brake pad na your champion. You sell 214. | Brake pads were your champion. You sold 214. |
| Slow time | February cold small. No wahala, e happen to everybody. | February was slow. It happens to everyone. |
| Unsure line | Check this one. We no too sure. | Check this line. We weren't sure. |
| Error | We no fit read this page. Snap am again for better light. | We couldn't read this page. Retake it in better light. |

## Colour

- Ground every screen in `paper`; raise cards, sheets and inputs on `paper-raised`.
- Set body copy in `text` and secondary copy in `text-muted`, on `paper` or `paper-raised`.
- Use `ink` for primary buttons, links, the focus ring and every notebook value. Text on an ink fill is `on-ink`.
- `rule` and `margin` are decoration only. Never put text in them and never use `margin` red for errors.
- `cover` is the brand: StorySlide grounds, the share card band, the confirmed tick. Text on it is `on-cover`.
- `gold` belongs to the gift: the Unwrap button, the ribbon on slides and the share card edge. Never use gold for text on paper; text on gold is `on-gold`.
- Unsure entries use `pencil` and always carry the words Check this line. Errors use `danger` with words. Never rely on colour alone.
- Night market is the dark theme. Every token has a night value; never hard-code a colour.

## Type

- Interface type is Schibsted Grotesk (`sans`): `title-1` once per screen, `title-2` for sections and sheets, `body` for copy, `body-strong` for labels and buttons, `small` for help text, `caption` as the smallest size.
- Notebook type is Kalam (`hand`): `ink-entry` for extracted lines, `ink-note` for story sentences, `ink-hero` for the one big number on a slide.
- Body leading is 28px so copy sits on the ruled lines. Keep lines under 60 characters on phones.
- Numbers: show naira as ₦4,820,000 with commas; tabular numbers in lists.

## Space and layout

- Spacing steps are `space-1` 4px up to `space-12` 48px. The vertical rhythm is `rule-pitch` 28px; EntryRow height and NotebookPage rules follow it.
- The red margin line sits at `margin-x` (40px on phones, 56px from 640px). Notebook content starts `space-3` right of it.
- Screen padding right of content is `space-4`. Sections are `space-8` apart.
- Put the main action at the bottom, within thumb reach, full width on phones.
- Desktop: one centred column at `column-max`, with the story player at 360px. No sidebars.

## Shape and depth

- `radius-md` for buttons, pages, toasts and cards; `radius-sm` for inputs and chips; `radius-sheet` for sheet tops and slides; `radius-pill` only for the Unwrap button and dots.
- `shadow-page` lifts paper off the table; `shadow-sheet` sits under sheets and toasts. No other shadows, no gradients.

## Motion

- Taps answer in 120ms. Sheets slide in 240ms with ease-out.
- The unwrap is the one orchestrated moment: the green cover opens, the gold ribbon slides off, and the first slide rises, about 900ms in total.
- Story slides advance on tap; auto-advance after 6 seconds.
- With reduced motion on, replace every movement with a quick fade.

## Accessibility

- Focus ring: 2px solid `ink`, 2px offset, on every interactive element, in both themes.
- Touch targets at least 48px tall; toggles at least 40px.
- Every image of a notebook page has alt text with the page number and date. Story slides expose their text to screen readers in order.
- Form errors set `aria-invalid` and say how to fix it.

## Iconography

- Use Lucide icons at 20px or 24px, 1.75 stroke, in `currentColor`, always next to a word on buttons. Only these: camera, mic, check, pencil, share-2, trash-2, x, chevron-left, chevron-right.
- No emoji, no illustrations of people. The notebook itself (rules, margin, ribbon) is the imagery.
- The product name is set in plain type; there is no logo mark yet.
