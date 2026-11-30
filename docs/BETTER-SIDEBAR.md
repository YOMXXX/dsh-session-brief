# better-sidebar integration

`dsh-better-sidebar` exposes `ctx.betterSidebar.registerTab` to every plugin. The plugin uses it as
its primary surface and keeps the header chip + `shell.overlay` panel as a fallback, so a profile
without better-sidebar loses nothing but the sidebar page.

```js
ctx.inject(['betterSidebar'], (scope) => {
  scope.effect(() => scope.betterSidebar.registerTab({
    id: 'session-brief',
    title: t('tab'),
    component: ({ scope: tabScope }) => h(TabView, {
      ctx: scope,
      sessionId: tabScope.sessionId,
      t: t(),
    }),
  }), 'session-brief: better-sidebar tab')
})
```

The tab cannot receive the slot `useProjection` prop, so it borrows the retained session binding
(`ctx.sessions.binding(sessionId).session.projections.faceOf('sessionBrief')`) and re-attaches when
the session catalog changes.

## Compatibility

- Declared with `ctx.inject(['betterSidebar'], …)`: absent better-sidebar simply skips the tab.
- Built against `dsh-better-sidebar@0.33.0`; only the documented `registerTab` API is used.
- The tab title follows the active locale through the plugin's own `t()`.
- Uninstalling better-sidebar leaves the chip and panel untouched.

## Verification checklist

- [ ] better-sidebar installed and enabled; the **Brief** tab appears next to Files / Git / Tasks.
- [ ] Switching conversations updates the tab content.
- [ ] `Copy handoff` works from the tab.
- [ ] Disabling better-sidebar brings back the header chip; the panel still opens.
