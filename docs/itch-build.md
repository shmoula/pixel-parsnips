# itch.io HTML5 build

The game ships in two places from the same source:

| Where | Build | Base | Output |
|---|---|---|---|
| Vercel (`pixel-parsnips.vercel.app`) | `npm run build` (run by Vercel) | `/` | `dist/` |
| itch.io (playable in browser) | `npm run build:itch` (run locally) | `./` | `dist-itch/` → `release/pixel-parsnips-itch.zip` |

itch.io serves an HTML5 game from a subpath inside an iframe
(`html-classic.itch.zone/html/<id>/index.html`), so every asset path has to be
relative. The Vercel build keeps absolute paths and is not touched by any of this.

## Build the zip

```bash
npm run build:itch
```

It type-checks, builds with `--base ./` into `dist-itch/`, fails if `index.html`
still has a root-absolute `src`/`href`, and writes `release/pixel-parsnips-itch.zip`
with `index.html` at the archive root. Both folders are git-ignored.

- **Analytics:** the PostHog key comes from `.env.local` (`VITE_POSTHOG_KEY`), as for
  `npm run dev`. Without it the script warns and the build sends nothing.
- **Version:** events from this build carry `app_version = itch-<short sha>`. Build
  from a clean, committed tree so the sha means something.
- **Traffic tag:** on itch.io's hosts every event carries `traffic = prod`
  (see `src/analytics/traffic.ts`); `$host` is the itch CDN, not Vercel.

Never open the built zip's `index.html` from a local server to "check it": it holds
the real key and would send local events. To test locally, build a throwaway copy
with the key emptied, e.g.
`VITE_POSTHOG_KEY= npx vite build --base ./ --outDir /tmp/pp-itch --emptyOutDir`.

## Upload (first time, in the itch.io dashboard)

1. **Kind of project:** HTML.
2. **Uploads:** add `release/pixel-parsnips-itch.zip`, tick *This file will be played
   in the browser*.
3. **Embed options** (suggested): viewport 1024 × 720, *Mobile friendly* on,
   *Fullscreen button* on. Below 768 px wide the game switches to its phone layout, so
   the embed also works on a narrow screen.

## Check inside the embed

- [ ] The game loads: fonts, crop sprites, soil and wood textures all show.
- [ ] A save survives a reload of the itch.io page.
- [ ] Sound starts on the first tap (browsers block audio before a gesture).
- [ ] The gear menu and every modal (Day Summary, season, bankruptcy) fit the embed.
- [ ] On a phone: plays, the bottom bar is reachable, fullscreen works.
- [ ] *More small games that end →* on an end screen opens the creator page in a new
      tab and leaves the result on screen.
- [ ] In a private window, the game still plays. Browsers that block third-party
      storage throw on `localStorage` inside the iframe; the save then just doesn't
      persist (the write is guarded, so the game doesn't crash).
- [ ] PostHog: a test event arrives with `traffic = prod`, `$host` on `itch.zone`,
      and `app_version = itch-<sha>`.

## Later: push with butler

Once the itch.io project exists and its slug is known, uploads can be scripted with
[butler](https://itch.io/docs/butler/) instead of the dashboard:

```bash
butler login
npm run build:itch
butler push release/pixel-parsnips-itch.zip shmoula/<project-slug>:html5 --userversion "$(git rev-parse --short HEAD)"
```

After the first push, open the upload in the dashboard once and tick *This file will be
played in the browser*; later pushes to the same channel keep that setting.
