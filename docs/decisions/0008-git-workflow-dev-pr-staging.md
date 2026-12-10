# 0008 Git workflow: dev branch, one PR as staging

Date: 2026-12-10. Status: accepted.

## Context

Each production deploy costs 15 credits. Only deploy previews get their own database branch.

## Decision

Work on dev. Keep one open pull request from dev to main; its deploy preview is staging. Merge to main only at three release points: skeleton, release candidate, final. Branch deploys off, deploy previews on.

## Consequences

Free testing with isolated data. Merges to main are deliberate and rare.
