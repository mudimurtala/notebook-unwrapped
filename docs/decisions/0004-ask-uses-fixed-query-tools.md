# 0004 Ask your notebook uses fixed query tools

Date: 2026-12-10. Status: accepted.

## Context

Letting a model write SQL risks wrong answers, data leaks across notebooks and injection.

## Decision

The model may only call a small set of parameterised queries (top items, sales by month, item history, best day, totals for a date range), always scoped to one notebook id on the server.

## Consequences

Safe and predictable. Some questions will be answered with: I can't answer that yet. New questions mean new tools.
