## What changed and why

<!-- One short paragraph per REQ code. If there is a spec, link docs/specs/REQ-<n>-*.md. -->

## Risk tier

<!-- Pick one, delete the other lines. Reviewers read by tier, not by author (person or AI). -->

- **High**: permissions, login, money, migrations or data deletion, secrets, CI and infrastructure, or touching paths in `.github/CODEOWNERS`. The project owner reads every line and runs `/security-review`.
- **Medium**: business logic, APIs, queries. Read the tests and the logic carefully.
- **Low**: UI, text, docs, refactors covered by tests. Skim, rely on CI.

## Evidence

<!-- Commands run and real results (test counts, exit code), screenshots or video for UI changes. Never a bare "passed". -->

## Test cases

<!-- Test case table per docs/12 section 8. Bug fixes: the test reproducing the bug failed before the fix. -->

## Alternatives the agent considered

<!-- Written by the AI; alternatives considered and rejected, and why; places the agent is unsure about. -->

## Not verified

<!-- What has not been run or tested yet, and why. -->

## Needs careful review

<!-- Specific places (file:line) that need input. If tests were deleted/skipped or lint disabled, write [relax checks] with the reason. -->
