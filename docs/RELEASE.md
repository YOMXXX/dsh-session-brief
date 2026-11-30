# Release checklist

## 1. Local checks

```sh
cd <this repo>
npm test
npm run pack:check
```

- [ ] 98 tests green
- [ ] tarball contains `index.js`, `src`, `client.js`, `cordis.patch.yml`, `locale`, `icon.svg`,
      the two DETAIL docs, `docs/BETTER-SIDEBAR.md`, `docs/preview.svg`, the READMEs and the CHANGELOG
- [ ] `npm run pack:check` rejects `test/`, `scripts/`, `.github/`, `docs/pr-body.md`,
      `docs/RELEASE.md` and `docs/awesome-entry.yml`

## 2. Publish to npm (needs your account)

```sh
npm login                 # one-time
npm whoami
npm publish               # public, no build step, no install scripts
npm view dsh-session-brief version dist-tags.latest
```

`npm publish` cannot be undone; `npm unpublish` is restricted after 72 hours. Wrong version?
publish a new patch instead.

## 3. Get listed in the plugin market

The market reads `https://awesome-dsh-plugin.com/plugins.json`, generated from
[awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin). Submission is one
YAML file (`docs/awesome-entry.yml`); the READMEs there are generated.

1. The repository must be at least one day old and declare `dsh.bundle` (it does).
2. Add `data/plugins/YOMXXX__dsh-session-brief.yml`.
3. Open the PR with the body in `docs/pr-body.md`.
4. After merge, the site and the market pick it up within about a day.

## 4. better-sidebar ecosystem

Open a PR against `omdsh-dev/DSH-better-sidebar` adding the plugin to the tab-plugin table in
both READMEs, and add the `dsh-better-sidebar` topic to the repository. This is where the
distribution comes from: the host has ~342K monthly downloads.

## 5. Verify like a user

```sh
dsh plugin --profile market-check add dsh-session-brief
```

In a clean profile: install → enable → run three turns → open the brief → check the hero, the
four KPI tiles, the turn pulse, the token donut, the file ranking and the failure card → copy the
handoff → start a new session in the same workspace and confirm the journal context line. Then
`/brief resume off` and confirm it no longer injects. Repeat at a 380 px sidebar width and with
**Reduce motion** enabled.

## 6. Later versions

1. Bump `version`, add a `CHANGELOG.md` section.
2. `npm test`, `npm run pack:check`, `npm publish`, `gh release create v<version>`.
3. The market picks up the new npm version automatically.

## 7. Kill line

If the plugin has fewer than 300 installs after 7 days, stop feature work and review distribution
(readme screenshots, better-sidebar listing, comparison table) before adding scope.
