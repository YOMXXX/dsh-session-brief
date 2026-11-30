A zero-LLM session brief: what this session set out to do, what changed, what broke, and what is
next — plus a private journal the next session can resume from.

**What it does.** A `sessionBrief` projection folds the committed session log into one bounded
brief: the goal, each turn's prompt/outcome/duration/tools, files written by the file tools,
failures (including shell exit codes, classified soft vs hard and resolved when the same command
later succeeds), the token breakdown, and open items. A header chip (or a better-sidebar tab when
that plugin is installed) shows it live; one click copies a Markdown handoff. Completed turns
write a private journal under `~/.dsh/session-brief/`, and a fresh session in the same workspace
receives the previous journal as a visible context line (≤1200 chars, once per session).

**What it never does.** No model call, no embedding, no network, no external binary, no session
log mutation. Journals are private by default (`workspace` mode is opt-in and writes a
`.dsh/.gitignore`); common secret shapes are masked before truncation.

**The dashboard.** Every surface renders the same Session Pulse dashboard: a hero with a fact
strip, four KPI tiles with micro-charts (tool sparkline, edit sparkline, hard/soft split,
token mini-donut), a turn pulse chart (height = tools, color = outcome), a token-mix donut, a
top-files ranking and a hard/soft open-failure bar with the failure list. The panel uses two
chart columns, the sidebar tab collapses to one, and `prefers-reduced-motion` disables the
entrance animations. No chart library, no build, no network; all colors are DSH theme tokens.

**Verified locally.** The fold was checked against a real 1,752-event session: goal, 6 turns, 31
files, 9 failures (after fixing exit-code detection), token breakdown and outcomes now match the
log. Fork-inherited events are skipped like the official action-card projection. 98 unit tests
cover failure levels, apply_patch, compaction, journal safety, resume selection and the chart
geometry. The host row applies on DSH Desktop 0.2.3-alpha.2 and both client surfaces register
(`session-brief` in the session header utilities, `session-brief-panel` in `shell.overlay`).

**Install.** `dsh plugin add dsh-session-brief`. Plain ESM, zero runtime dependencies, no build.

This PR adds one file: `data/plugins/YOMXXX__dsh-session-brief.yml`.
