---
name: spec
description: Write a short spec before coding a non-trivial change: restate what you understood, ask focused multiple-choice questions, write docs/specs/REQ-<n>-<name>.md (Goal, Context, Constraints, Done when, slices), stop for the user to review after the first slice. Use when building a feature or project from scratch, when a request touches many files, changes business logic, data or permissions, or is still ambiguous; when the user says "plan", "spec", "lên kế hoạch", "đặc tả".
---

# Write a spec before coding

Agents write code very fast, but fixing it to match intent is slow: the part worth investing in is agreeing on **what to build and what done means** before writing. Keep the spec short so people read all of it and can review it; plans thousands of lines long never get a real review.

**No spec needed:** text fixes, small bugs with a known cause, single-file changes. Just do them.

## 1. Interview

Building from scratch drifts from intent most easily: the agent fills every gap the user left with guesses, then builds everything on top of them. The goal of this step is to surface those guesses early, while fixing them is cheap.

Read first: the REQ line in `docs/10` (team mode: the issue, `gh issue view <n>`), `docs/16-preferences.md` (the project owner's taste), the related feature's `README.md`, `docs/14` (active BRs), the current code.

1. **Restate what you understood** in 3–5 lines ("I understand you want…"), with the list of **assumptions** you are using. Users correct wrong points more easily than they think of everything they need to say.
2. **Ask focused questions**: only ask questions whose different answers lead to different products; high-impact questions first. Usually:
   - Who uses it, in what situation, what outcome do they want?
   - What is it like (app, page, screenshot)? What do they **not** want?
   - Edge and error cases: empty data, duplicates, over limits, no permission, done twice?
   - What must not change (existing data, APIs with users)? What wins in a trade-off (speed, looks, completeness)?
   - How will we know it is done (how will the user try it)?
3. **Every question is multiple choice**: 2–4 concrete options, the recommended one first with a short reason (Claude Code: use the multiple-choice question tool). Use open questions only when you cannot guess the options.
4. **At most about 4 questions per round, 2 rounds.** For anything not asked, pick the most common, simplest option and record it in the spec's "Own choices" section for the user to correct later. Do the same when the user answers "up to you".
5. **If the user forgets to answer a question, keep it; do not choose for them.** Record it in the spec's "Awaiting answers" section, continue with the parts that do not depend on it, and repeat it at the top of your next message (the full question with its options) until the user answers or says "up to you". If the question blocks the next piece of work, stop and wait.
6. **If an answer is ambiguous, ask back; do not guess** (follow-up rounds do not count toward the limit above). Ambiguous means the answer can be read two ways that lead to different products, or uses subjective words ("nicer", "professional", "as usual"). Ask back by stating the concrete readings: "Do you mean (a) … or (b) …?", or "I take it as …, right?". Do not repeat the original question verbatim.

Do not ask what reading the code or `docs/16` would tell you. If the UI or flow is unclear: offer 2–3 short directions (layout, screen flow in words or a diagram) for the user to choose from instead of asking them to describe it.

## 2. Write the spec

File `docs/specs/REQ-<n>-<short-name>.md`, **under about 200 lines**:

```markdown
# REQ-<n>: <name>

## Goal

<one paragraph: who, needs what, why>

## Context

<related code and features (paths), applicable BRs, existing decisions (ADRs)>

## Constraints

- <what must not change, technical limits, security, performance>

## Done when

- [ ] <testable condition: input → result, including error and no-permission cases>

## File scope

- Change: <files and folders to change or add>
- Affected: <other places using the code being changed (found with grep), to be checked or updated>

## Slices

1. <a thin slice that runs end to end (UI → logic → data), not layer by layer>

## New or changed business rules

<BR-<n> added/changed, to be recorded in docs/14>

## Out of scope

- <things the user might expect but that are not in this round>

## Awaiting answers

- <questions asked but not yet answered, with options; repeat until answered>

## Own choices

- <what the agent decided because there was no time to ask or the user said "up to you", with the reason>
```

"File scope" comes from the real code, not guesses: read the feature map (`docs/design/README.md`), then grep the functions, tables and routes being changed to find every place that uses them. In large projects this is where things go wrong most: changing one place without knowing others depend on it. While working, if you need to change a file outside the list, update the spec and say why.

Every "Done when" item must be testable by a test or a manual run: it is the input for the `test-design` skill and for the `reviewer` and `verifier` subagents.

## 3. Agree and build

- Show the spec to the user; revise until they agree. Record decisions in the "Decision / result" column of the REQ line.
- Large changes: start the coding in a **new session** (or after `/clear`) with only the spec, so the context no longer holds the rambling discussion.
- Build slice by slice, each slice with its own tests and commit. If you find the spec is wrong, fix the spec first; do not quietly do something different.
- **Stop after the first slice** of a feature or project built from scratch: tell the user how to try or view it (command, page path, screenshot), ask whether it is on track, and only then continue. A drift caught now costs only about a tenth of the effort.
- When the user corrects you with "I prefer X" and it will hold next time: record it in `docs/16-preferences.md`.
- Done: the lasting description (behavior, BRs, diagrams) goes into the feature's `README.md`; the spec file stays as the history of "why it was done this way".
