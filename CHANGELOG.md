# Changelog

Keep a Changelog; semantic versioning.

## 0.1.0 — 2026-11-30

First release.

- **`sessionBrief` projection**: folds the committed session log into one bounded brief
  (goal, turns, prompts, outcomes, files, failures, commands, todos, token breakdown, open items).
  Fork-inherited events are skipped; ignored events return the same state reference.
- **Failure classification**: `isError`, structured errors, shell `[exit code: N]` and
  `meta.stopped`; `soft` (exploratory misses) vs `hard` (tests/builds/writes); a later successful
  run of the same command resolves the older failure.
- **Files from successful results**: `write` / `edit` / `apply_patch` (`input` key, add/update/
  delete/move) / `str_replace_editor`; failed calls never count; bash edits are explicitly
  untracked.
- **Private journal**: `~/.dsh/session-brief/<workspace-key>/<UTC-date>-<sid12>.md`, written on
  completed turns with an atomic replace, `0600` files, a machine-checkable header and a resume
  section. `workspace` mode is opt-in and writes `.dsh/.gitignore`.
- **Resume**: a fresh session receives the newest usable journal as a visible context line
  (`source.kind = 'session-brief'`, ≤1200 chars, once per session, deduped against the log).
- **UI**: a better-sidebar tab when `ctx.betterSidebar` exists, otherwise a session-header chip
  and a full panel over `shell.overlay`; bilingual (en/zh); error boundaries.
- **`/brief` command**: status, markdown handoff, journal and resume toggles.
- 81 unit tests covering the fold, failure levels, fork cut, compaction, journal safety and
  resume selection.
