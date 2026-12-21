# Technical decisions (ADR)

Each technical decision that is **hard to reverse or likely to be questioned** gets a short file: choice of technology,
DB, authentication approach, deployment approach, main data structures, accepting a limitation, abandoning an approach.
Purpose: five years later a newcomer (or AI agent) knows **why** it was chosen and **what was considered**, instead of
guessing and redoing it from scratch.

## Rules

- Create `NNNN-short-name.md` (increasing number, 4 digits) from [0000-template.md](./0000-template.md), in the same PR as
  the change. In code and other docs refer to it as `ADR-NNNN`.
- The **rejected alternatives and why** section is the most important: never leave it empty.
- Do not edit the content of an accepted decision. To change course, write a new ADR stating `Supersedes ADR-NNNN`, and
  change the old ADR's status to `superseded by ADR-MMMM`.
- No ADR for small, easily changed things (variable names, a utility library you can replace in an afternoon).

## Index

| ADR | Decision | Status | Date |
| --- | -------- | ------ | ---- |
