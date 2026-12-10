# 0001 React, Vite and Netlify Functions

Date: 2026-12-10. Status: accepted.

## Context

We have four days and Mudi's daily stack is React, TypeScript, Vite and Tailwind. The app needs a few API routes, not server rendering.

## Decision

Build a single page app with Vite and React. Put the backend in Netlify Functions (.mts, modern syntax) with explicit paths under /api.

## Consequences

Fast to build in a known stack. No SSR, so public story pages rely on CDN-cached JSON and client rendering. Moving to a full stack framework later is possible but not planned.
