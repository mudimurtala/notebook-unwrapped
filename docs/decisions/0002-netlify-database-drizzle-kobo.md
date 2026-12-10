# 0002 Netlify Database with Drizzle, money in kobo

Date: 2026-12-10. Status: accepted.

## Context

The hackathon features Netlify Database. Sales figures must be exact.

## Decision

Use Netlify Database (Postgres) through Drizzle ORM with the native netlify-db adapter. Generate migrations into netlify/database/migrations. Store all money as integer kobo (bigint).

## Consequences

Typed queries and automatic migrations on previews and production. No floating point errors. Formatting to naira happens only at display time in src/core/money.ts.
