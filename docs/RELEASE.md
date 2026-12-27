# Release checklist

## 1. Local checks

```sh
cd <this repo>
npm test
npm run pack:check
```

- [ ] 106 tests green
- [ ] tarball contains `index.js`, `src`, `client.js`, `cordis.patch.yml`, `locale`, `icon.svg`,
      the two DETAIL docs, `docs/preview.svg`, the READMEs and the CHANGELOG
- [ ] `npm run pack:check` rejects `test/`, `scripts/`, `.github/`, `docs/pr-body.md`,
      `docs/RELEASE.md`, `docs/awesome-entry.yml` and `docs/BETTER-SIDEBAR.md`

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

## 4. Verify like a user

```sh
dsh plugin --profile market-check add dsh-session-brief
```

In a clean DSH 0.4.0-rc.1+ profile (or DSH 0.3.0-rc.2+): install → enable → run three turns → open the brief from the
header chip and from the sidebar guide → check the hero, the four KPI tiles, the turn pulse, the
token donut, the file ranking and the failure card → use the timeline search and filters →
copy the handoff → start a new session in the same workspace and confirm the journal context line
and its source decoration. Then `/brief resume off` and confirm it no longer injects. Also
confirm the chip falls back to the overlay when the right-sidebar services are unavailable.
Repeat at a 380 px sidebar width and with **Reduce motion** enabled.

## 5. Later versions

1. Bump `version`, add a `CHANGELOG.md` section.
2. `npm test`, `npm run pack:check`, `npm publish`, `gh release create v<version>`.
3. The market picks up the new npm version automatically.
