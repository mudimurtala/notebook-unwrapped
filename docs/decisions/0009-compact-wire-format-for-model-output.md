# 0009 Compact wire format for model output

Date: 2026-12-10. Status: accepted.

## Context

After switching to Flash Lite with minimal thinking (ADR 0007), long pages still cost about 1 credit. Output tokens cost about 8x input tokens on `gemini-3.5-flash-lite`, and each line returned ten fields, most of them null or false. A 22-line page produced about 2,100 output tokens.

## Decision

The model writes a compact wire shape (`WirePageSchema`): short keys (`item`, `qty`, `price`, `amount`, `kind`), optional fields left out when empty, and flags (`struck`, `unsure`) present only when true. `fromWire()` converts it into the explicit domain shape (`PageReading`) that the rest of the app and `checkReading()` use.

## Consequences

The same 22-line page is about 57% smaller as JSON, so an estimated 0.5 credits instead of 1.1. The domain code stays readable. Two schemas must be kept in step; `schema.test.ts` covers the conversion with real reads from the lab.

## Amendment, 2026-12-10

The first check read after this change returned all 22 items with no amounts at all, because `price` and `amount` were optional and the model left them out. Money fields are now required on every line, with null allowed when the column is empty. Only non-money fields stay optional. A test refuses a line without them, and another checks the schema sent to the model marks them required.
