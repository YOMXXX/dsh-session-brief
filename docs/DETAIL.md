![A session brief dashboard: a hero with facts, four KPI tiles with micro-charts, a turn pulse chart, a token donut, a file ranking and a failure mix](preview.svg)

## Surfaces

- `dsh-session-brief` — the session-header chip (`conversation.session.header.utilities`).
- `dsh-session-brief-panel` — the full panel (`shell.overlay`), opened by the chip.
- `dsh-session-brief` tab — a better-sidebar page when `ctx.betterSidebar` exists.

## The dashboard

One projection view (`sessionBrief`) feeds every surface. The panel is a two-column grid; the
sidebar tab collapses to one column and a two-column KPI grid.

| Chart | Encoding |
|---|---|
| Turn pulse | bar height = tool calls, bar color = outcome, red pip = failed turn |
| Token mix | donut arcs = input / output / cache-read / cache-write, center = total |
| Top files | bar length = edit count, badge = write / delete / move |
| Failure mix | stacked hard / soft bar for open failures, then the failure list |

The charts are plain divs and SVG: no chart library, no build step, no network. All colors are
DSH theme tokens, every chart has a text alternative, and `prefers-reduced-motion` disables the
entrance animations.
