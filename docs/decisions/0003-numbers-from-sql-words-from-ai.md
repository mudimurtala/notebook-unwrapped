# 0003 Numbers from SQL, words from AI

Date: 2026-12-10. Status: accepted.

## Context

Language models can invent or miscount figures. A trader's year in review is only trusted if the numbers are right.

## Decision

Every total, count, ranking and date range is computed by SQL over confirmed entries. The model receives those facts and only writes kickers, lines and titles. Its output is checked so it cannot introduce new numbers.

## Consequences

Stories are trustworthy and repeatable. The prompt and validation must reject any figure not present in the facts.
