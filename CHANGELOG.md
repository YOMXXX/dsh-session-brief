# Changelog

Keep a Changelog; semantic versioning.

## 0.4.0 — 2026-12-27

DSH 0.4.0-rc.1 compatibility.

- `engines.dsh` and the DSH peer dependency now accept `^0.3.0-rc.2 || ^0.4.0-rc.1`: the manifest
  supports both the DSH 0.3 line and DSH 0.4.0-rc.1.
- Checked against the DSH 0.4 upgrade guides: the `agent/created` payload, `ctx.get('agents').get`,
  `workingDirectory.get`, `createUserMessage`, `agent.inject`, projection registration, the native
  `sidebarRight` / `sidebarRightTabs` services and the conversation/overlay client slots remain
  compatible. The resume-origin stylesheet does not read the removed transcript width variables.
- 106 unit tests green.

## 0.3.0 — 2026-12-17

DSH 0.3.0-rc.2 compatibility and a native Sidebar UI.

- **Native right sidebar**: registers the `dsh-session-brief` page type (kind `session-brief`)
  through `ctx.sidebarRightTabs`, with its body/title in `sidebar.right.pane.tab` and
  `sidebar.right.pane.tab.title` plus a guide entry. The header chip opens/focuses it.
- **Overlay fallback**: when the optional `sidebarRight` / `sidebarRightTabs` services are
  unavailable, the chip still toggles the `shell.overlay` panel. The old better-sidebar
  integration and its private session-binding reads are removed.
- **Timeline tools**: search over prompts/outcomes/edits/visible commands/failures and All,
  Failures, Edits and Compacted filter chips, with a visible match count.
- **More facts**: the hero reports compactions; the token card reports cache-read reuse; turns
  carry a compacted tag.
- **Resume decoration**: resume messages (`source.kind = 'session-brief'`) get a source line
  above the message that opens the brief.
- **Origin safety**: `side` sessions join subagents and forks in never writing a journal or
  receiving an automatic resume.
- **Current contracts**: `engines.dsh` and DSH peer dependencies target `^0.3.0-rc.2`; the
  projection registration result is explicitly observed through `Promise.resolve`; styles use
  only current theme tokens.
- **Tests**: manifest/theme-token/native-slot compatibility checks, thenable registration,
  search/filter helpers, cache share, compaction counts, and origin-safety regressions.
  106 unit tests.

## 0.2.0 — 2026-11-30

The Session Pulse UI.

- **Hero + facts**: gradient header with a live status dot, title, goal and a fact strip
  (active time, average turn, tool calls, turns).
- **KPI micro-charts**: four tiles with an animated count-up, a tool sparkline, a file-edit
  sparkline, a hard/soft failure split bar and a token mini-donut.
- **Turn pulse chart**: one bar per turn, height = tool calls, color = outcome, red pips on
  failed turns, and a hover/focus caption with the prompt, duration and failures.
- **Token mix donut**: input / output / cache-read / cache-write arcs with a legend, values and
  percentages; animated arcs that respect `prefers-reduced-motion`.
- **Top files and failure mix**: ranked edit bars with op badges, plus a hard/soft stacked
  bar for open failures and the failure list in the same card.
- **Timeline**: newest first, outcome-colored, with duration and tool/failure counts.
- **Responsive and accessible**: two chart columns in the panel, one in the sidebar tab, a
  two-column KPI grid under 520px, keyboard focus states, localized labels, theme-token colors,
  and a reduced-motion media query.
- 98 unit tests (17 new: chart axes, sparkline geometry, donut arcs, token segments, failure
  splits, file ranking, formatters, end-state labels, and the whole-session `stats.ms`).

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
