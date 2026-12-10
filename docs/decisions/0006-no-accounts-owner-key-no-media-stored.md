# 0006 No accounts, owner key, no media stored

Date: 2026-12-10. Status: accepted.

## Context

Traders will not sign up for a hackathon demo, but their sales data is private. Nigeria's data protection law applies.

## Decision

Creating a notebook returns a random owner key kept in the browser; the server stores only its SHA-256 hash and requires the key for owner actions. Photos and audio are processed in memory and never stored. Notebooks are private until the owner makes the story public. Owners can delete everything.

## Consequences

No login friction and little personal data held. Losing the browser storage means losing owner access; acceptable for this scope.
