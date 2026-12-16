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

## The itch.io project

- **Slug:** `pixel-parsnips`. Page: <https://shmoula.itch.io/pixel-parsnips>, Public
  since 2026-12-15.
- **Kind of project:** HTML.

## Upload (first time, in the itch.io dashboard)

This is how the first build went up on 2026-12-15.

1. **Uploads:** add `release/pixel-parsnips-itch.zip`, tick *This file will be played
   in the browser*.
2. **Embed options** (the ones that work):
   - Viewport **1024 × 720**.
   - *Mobile friendly* **on**.
   - *Fullscreen button* **on**.
   - ***Enable scrollbars* on.** With it off, the frame doesn't scroll. Pages taller
     than the frame are then cut off: the shop's perks can't be reached, and before
     031 the Restart button after bankruptcy couldn't either. Restart is now pinned to
     the bottom of the screen, but the shop still needs the scrollbar.

   Below 768 px wide the game switches to its phone layout, so the embed also works
   on a narrow screen.

## Screenshots

itch.io refuses screenshots larger than 3840 × 2160. The portrait stills (a phone
capture at @3x, the full bankruptcy screen at @2x) are taller than that, so scale them
to at most 2160 px high before uploading. `sips -Z` limits the longer side, which for
a portrait image is the height:

```bash
sips -Z 2160 docs/screenshots/release/phone.png --out /tmp/phone-itch.png
```

## Check inside the embed

- [ ] The game loads: fonts, crop sprites, soil and wood textures all show.
- [ ] A save survives a reload of the itch.io page.
- [ ] Sound starts on the first tap (browsers block audio before a gesture).
- [ ] The gear menu and every modal (Day Summary, season, bankruptcy) fit the embed.
- [ ] After a bankruptcy, Restart is on screen without scrolling, and the frame
      scrolls down to the shop's perks (*Enable scrollbars* on).
- [ ] On a phone: plays, the bottom bar is reachable, fullscreen works.
- [ ] *More small games that end →* on an end screen opens the creator page in a new
      tab and leaves the result on screen.
- [ ] In a private window, the game still plays. Browsers that block third-party
      storage throw on `localStorage` inside the iframe; the save then just doesn't
      persist (the write is guarded, so the game doesn't crash).
- [ ] PostHog: a test event arrives with `traffic = prod`, `$host` on `itch.zone`,
      and `app_version = itch-<sha>`.

## Later: push with butler

Uploads can be scripted with [butler](https://itch.io/docs/butler/) instead of the
dashboard. **Status (2026-12-15):** butler isn't installed on the maintainer's Mac
yet, so every upload so far was done by hand.

```bash
butler login
npm run build:itch
butler push release/pixel-parsnips-itch.zip shmoula/pixel-parsnips:html5 --userversion "$(git rev-parse --short HEAD)"
```

### First push: replace the hand upload

The live upload was added by hand in the dashboard, not by butler. So the first
`butler push` to a channel creates a **second** upload next to it rather than
replacing it. To switch over without the page showing two games:

1. Push the first time with `--hidden`. butler accepts it only on a channel's first
   push and refuses it on a channel that exists. The new upload stays off the page.

   ```bash
   butler push release/pixel-parsnips-itch.zip shmoula/pixel-parsnips:html5 --hidden --userversion "$(git rev-parse --short HEAD)"
   ```

2. In *Edit game*, tick *This file will be played in the browser* on the new upload.
3. Delete the hand upload.
4. Unhide the new upload and save.

Later pushes to the same channel (without `--hidden`) update that upload in place and
keep the browser-play setting.
