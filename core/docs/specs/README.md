# Change specs

Each non-trivial request (`docs/10` rule 5) has a `REQ-<n>-<short-name>.md` file written **before coding**, using the template in the `spec` skill (`.claude/skills/spec/SKILL.md`): Goal, Context, Constraints, Done when, Slices, New business rules, Out of scope. Under about 200 lines.

- The "Done when" section is the input for tests (the `test-design` skill) and for review (subagents `reviewer`, `verifier`).
- When done, the lasting description goes into the feature's `README.md`; the spec file stays as history: later readers learn why it was done that way.
- If the spec turns out wrong midway, fix the spec first, then do it differently.
