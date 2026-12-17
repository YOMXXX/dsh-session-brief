![A session brief dashboard: a hero with facts, four KPI tiles with micro-charts, a turn pulse chart, a token donut, a file ranking and a failure mix](preview.svg)

## Surfaces

- `dsh-session-brief` chip — the session-header action (`conversation.session.header.utilities`).
  It opens/focuses the native sidebar page and falls back to the overlay when the optional
  sidebar services are unavailable.
- `dsh-session-brief` native page — the official right-sidebar tab, registered with
  `sidebarRightTabs` under kind `session-brief`, localized through
  `sidebar.right.pane.tab.title`, and discoverable through the sidebar guide.
- `dsh-session-brief-panel` — the full `shell.overlay` fallback, opened by the chip only when the
  native page cannot be used.
- `conversation.chat.user.before` — a one-line “Resumed from the previous session brief” action
  above `user/message` rows whose `source.kind` is `session-brief`.

## The dashboard

One projection view (`sessionBrief`) feeds every surface. The panel is a two-column grid; the
sidebar tab collapses to one column and a two-column KPI grid.

| Chart | Encoding |
|---|---|
| Turn pulse | bar height = tool calls, bar color = outcome, red pip = failed turn |
| Token mix | donut arcs = input / output / cache-read / cache-write, center = total; the header note shows cache-read reuse |
| Top files | bar length = edit count, badge = write / delete / move |
| Failure mix | stacked hard / soft bar for open failures, then the failure list |
| Timeline | newest first; search/filter chips for All, Failures, Edits and Compacted; compacted turns carry a tag |

The hero fact strip also reports the number of compacted turns. Timeline searching is a pure
client filter over prompts, outcomes, edited paths, the visible command list and failures; it does
not change the KPI totals, file/failure lists or the copied handoff.

The charts are plain divs and SVG: no chart library, no build step, no network. All colors come
from the current DSH theme token set; every chart has a text alternative, and
`prefers-reduced-motion` disables the entrance animations.
