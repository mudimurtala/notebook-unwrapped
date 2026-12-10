# 0005 All AI through Netlify AI Gateway, Gemini Flash first

Date: 2026-12-10. Status: accepted.

## Context

The hackathon features AI Gateway, and credits are limited (180 credits per USD of model usage).

## Decision

Every model call goes through AI Gateway using the official SDKs with injected credentials. Gemini Flash is the default for vision, audio, writing and tool calling. Voxtral and Claude Haiku are fallbacks chosen by measured quality.

## Consequences

No provider keys to manage. Low cost per page. Model choice can change in one place in src/core/ai.
