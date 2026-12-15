# 030 — Distribution

**Status:** Implemented · **Date:** 2026-12-15 · **Effort:** S
**Scope source:** `backlog.md` → *Backlog — Distribution & Marketing*, rows **D1, D2, D3, D5**
**Out of scope:** D4 (feedback ask) and D6 (copy-result button) — later rows.

---

## Problem

The game has one public home (`pixel-parsnips.vercel.app`) and no way out of it. Four gaps:

1. **A finished run is a dead end.** The screens that end a run show the result and a
   restart button. A player who enjoyed the run has nowhere to go to see what else the
   developer makes, or to follow for the next game.
2. **There is no itch.io build.** `vite.config.ts` sets no `base`, so a production build
   loads its assets from `/`. itch.io serves HTML5 games from a subpath inside an iframe,
   where every `/assets/…` request 404s.
3. **The release stills are incomplete.** `docs/screenshots/` has four desktop shots; there
   is no bankruptcy screen, no phone view, and nothing at the sizes an itch.io cover or an
   X banner needs.
4. **Analytics can't tell real players from us.** In August most `page_loaded` events came
   from localhost or automated browsers. Those events are still needed (dashboard seed
   passes send from localhost), so the fix is to label them, not drop them.

## Goals

- **D1** Every screen that ends a run links to the developer's itch.io creator page.
- **D2** One command produces an itch.io-ready zip; the Vercel build is unchanged.
- **D3** Bankruptcy, phone, itch.io-cover and X-banner stills, captured locally.
- **D5** Every analytics event says whether it is `prod`, `dev` or `automation` traffic.

## Non-goals

- Publishing to itch.io (`butler push`): the itch.io project doesn't exist yet. Documented
  in `docs/itch-build.md` so it is one command once it does.
- Dropping dev or automated events.
- The run-recap GIF (recorded by hand, outside the repo).

---

## D1 — Home link on run-ending screens

**Screens that end a run:**

| Screen | Condition |
|---|---|
| `BankruptcyScreen` | `phase === 'bankrupt'` |
| `SeasonTransitionModal`, variant `failed` | `phase === 'season_failed'` |
| `SeasonTransitionModal`, variant `victory` | `phase === 'season_4_won'` |

Not `passed`: that variant is mid-run.

**Requirements**

- FR-1.1 The link text is exactly **"More small games that end →"** and points at
  `https://shmoula.itch.io` (the creator page, which has the Follow button; not
  `itch.io/profile/…`).
- FR-1.2 It opens in a new tab (`target="_blank" rel="noopener"`) so the result stays on
  screen.
- FR-1.3 It sits on the same screen as the result and is **visible without scrolling at a
  375 × 667 viewport** on all three screens. It is not in the gear menu.
- FR-1.4 Opening it (primary click, keyboard, or middle-click via `auxclick`) tracks `home_link_clicked`:

  | Property | Type | Value |
  |---|---|---|
  | `surface` | `'bankruptcy_screen' \| 'season_modal'` | which UI the link was on |
  | `outcome` | `RunOutcome` (`'bankrupt' \| 'season_failed' \| 'won'`) | how the run ended |
  | `day_reached` | `number` | `currentDay` at the end of the run |

  `EVENT_VERSIONS.home_link_clicked = 1`.

**Placement.** The bankruptcy screen is a tall page (title, cause, medal, five stats,
records, insight, buttons) that always scrolls at 375 px, so the link goes directly under
the medal: the last line of the result header, before the stats. The season modal is short
enough to fit, so the link is the card's last line, under the action buttons.

## D2 — itch.io HTML5 build

- FR-2.1 `npm run build:itch` type-checks, builds with relative asset paths
  (`--base ./`) into `dist-itch/`, and writes `release/pixel-parsnips-itch.zip` with
  `index.html` at the zip root.
- FR-2.2 `npm run build` (Vercel) is untouched: absolute base, `dist/`.
- FR-2.3 The itch build is stamped `app_version = itch-<short sha>` so its events are
  distinguishable from a local `dev` build.
- FR-2.4 Writing the save must never throw. A third-party iframe with storage blocked
  (Chrome incognito, strict tracking protection) throws on `localStorage`; every other
  write in the codebase already swallows that, but the game-state save did not, which
  would crash the game on the first state change inside itch's embed. The game is then
  playable but forgets the run on reload. A run whose ending failed to save is not added
  to the personal records (the end screen still shows its recap): otherwise a reload
  restores the pre-ending snapshot and the same run is counted twice.
- FR-2.5 `docs/itch-build.md` covers the upload settings, the in-embed check-list, and a
  `butler push` command for when the project exists.
- `dist-itch/` and `release/` are git-ignored.

## D3 — Release stills

Captured against a local production build with `VITE_POSTHOG_KEY` emptied (analytics
never initialises; zero PostHog requests observed during capture), never the live site. Saved under `docs/screenshots/release/`:

| File | Size | Content |
|---|---|---|
| `bankruptcy.png` | 880 × 1174 @2x | Full bankruptcy page (centre crop of a 1280-wide capture): cause, medal, the D1 link, stats, the tax insight |
| `phone.png` | 375 × 812 @3x | Mid-run farm at phone width |
| `itch-cover.png` | 630 × 500 | Crop of the Day Summary with the tax line legible |
| `x-banner.png` | 1500 × 500 | The 6 × 2 grid of growing crops (1280-wide capture) over the game's own soil backdrop, at one scale; crops inside the centre ~1200 × 360 |

States are real-engine saves (simulator strategies), played one turn forward in the
browser; see `docs/screenshots/release/README.md`.

## D5 — Traffic tagging

- FR-5.1 On analytics init, register a PostHog super-property `traffic`, so it rides on
  every event including PostHog's own:
  1. `automation` when `navigator.webdriver` is true (checked first: an automated browser
     on the production host is still automation);
  2. `prod` when the hostname is `pixel-parsnips.vercel.app`, `itch.io` or a subdomain of
     it, `itch.zone` or a subdomain of it (`html-classic.itch.zone`, `html.itch.zone`), or
     itch's legacy CDN `v6p9d9t4.ssl.hwcdn.net`;
  3. otherwise `dev` — localhost, `127.0.0.1`, LAN addresses, Vercel preview deployments
     (`pixel-parsnips-*.vercel.app`), `file:` and anything not on the list.
- FR-5.2 Events are never dropped on account of `traffic`.
- FR-5.3 Unknown hosts default to `dev`: `prod` means "a host we ship to". A new
  production domain needs adding to the list; PostHog's `$host` still shows any host that
  lands in `dev` unexpectedly.

**Follow-up outside the repo:** set the PostHog project's internal/test-account filter to
`traffic = prod`.

## Acceptance

- `npm test && npm run lint` green.
- Component tests: link present on bankruptcy, failed and victory screens, absent on
  passed; correct `href`, `target`, `rel`; click tracks the event with the right props.
- Analytics tests: `classifyTraffic` truth table; `initAnalytics` registers `traffic`.
- `npm run build:itch` produces a zip whose `index.html` references `./assets/…`.
- The four stills exist at the sizes above.
