# 030 — Distribution: plan

Spec: [spec.md](spec.md). Order: D5 → D1 → D2 → D3, so the stills show the D1 link.

## D5 — traffic tagging

1. `src/analytics/traffic.ts` — pure `classifyTraffic({ hostname, webdriver })` plus
   `detectTraffic()` bound to `location` / `navigator`.
2. `track.ts` — after `ph.init(…)`, `ph.register({ traffic: detectTraffic() })`.
   `register` (not a `track`-level global) so PostHog's own events carry it too, which the
   project-wide test-account filter needs.
3. Tests: `tests/analytics/traffic.test.ts` (truth table), `track.test.ts` (register
   called on init; mock gains `register`).

## D1 — home link

1. `src/components/HomeLink.tsx` — `HOME_URL`, `HOME_LINK_TEXT`, `<HomeLink surface outcome
   dayReached />`: an `<a target="_blank" rel="noopener">` that tracks on click.
2. `events.ts` — `HomeLinkSurface`, `home_link_clicked` in `EventPropsMap` and
   `EVENT_VERSIONS` (1).
3. `BankruptcyScreen` — `<HomeLink surface="bankruptcy_screen" outcome="bankrupt"
   dayReached={daysPlayed} />` under `MedalBadge`.
4. `SeasonTransitionModal` — after `EventsUnlockTease`, for `failed` / `victory` only, with
   `outcome` `season_failed` / `won` and `dayReached={currentDay}`.
5. Tests: both component test files (mock `../../src/analytics/track`, as `GameMenu.test`
   does), `events.test.ts` version entry.
6. Measure the link's bounding box at 375 × 667 in the preview.

## D2 — itch build

1. `scripts/itch/zip.ts` — dependency-free zip writer (Node `zlib.deflateRawSync`, a
   table CRC-32), deflate or store per entry, fixed 1980-01-01 timestamps for
   reproducible bytes.
2. `scripts/itch/build.ts` — sets `VITE_APP_VERSION=itch-<sha>`, warns if no PostHog
   key, calls Vite's `build({ base: './', build: { outDir: 'dist-itch' } })`, refuses an
   `index.html` with root-absolute `src`/`href`, zips with `index.html` first.
   TypeScript run through `tsx`, like `scripts/sim` (the repo has no `@types/node`).
3. `package.json` — `"build:itch": "tsc -b && tsx scripts/itch/build.ts"`.
4. `.gitignore` — `dist-itch`, `release`; `eslint.config.js` ignores both.
5. `useGameEngine.saveState` — try/catch (matches `records.ts`, `onboarding.ts`, `sfx.ts`).
   Test: a throwing `setItem` doesn't break a state change.
6. `docs/itch-build.md`. Tests: `tests/scripts/itchZip.test.ts` reads the archive back
   through its central directory and checks CRCs.

## D3 — stills

A local `vite build --base ./` with `VITE_POSTHOG_KEY=` (no init at all), served
statically; Playwright in fresh contexts with `deviceScaleFactor` 2 (3 for the phone);
states injected through the `pixel-parsnips-state` save, generated from the real engine
with the simulator's strategies, then played one turn forward. Crops and the banner
composite with `magick`. The same static copy, embedded cross-site at a subpath, served
as the D2 iframe check (assets 200, save survives reload).
