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
- **Upload:** one, `pixel-parsnips-html5.zip`, pushed by butler to the channel
  `html5` and ticked *This file will be played in the browser*. Updates go through
  butler (see [Update the game](#update-the-game-butler)), not the dashboard.

History: the first build was added by hand in the dashboard on 2026-12-15. On
2026-12-16 it was replaced by butler's `html5` upload and deleted.

## Embed options (Edit game page)

These are set once for the whole game and survive a change of upload. The ones that
work:

- Viewport **1024 × 720**.
- *Mobile friendly* **on**.
- *Fullscreen button* **on**.
- ***Enable scrollbars* on.** With it off, the frame doesn't scroll. Pages taller
  than the frame are then cut off: the shop's perks can't be reached, and before 031
  the Restart button after bankruptcy couldn't either. Restart is now pinned to the
  bottom of the screen, but the shop still needs the scrollbar.

Below 768 px wide the game switches to its phone layout, so the embed also works on a
narrow screen.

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

## Update the game (butler)

The live upload is updated with [butler](https://itch.io/docs/butler/). butler
(v15.32.0) is installed and logged in on the maintainer's Mac. On a new machine,
install it from itch.io and run `butler login` once.

From a clean, committed `master`:

```bash
npm run build:itch
butler push release/pixel-parsnips-itch.zip shmoula/pixel-parsnips:html5 --userversion "$(git rev-parse --short HEAD)"
butler status shmoula/pixel-parsnips:html5
```

- Always push to the channel **`html5`**. A push there replaces the build of the one
  live upload and keeps its browser-play setting. A push to any other channel name
  creates a second upload (see below).
- butler unpacks the zip and uploads its files, so `index.html` stays at the root.
- After the push, itch.io first processes the build, then unpacks it for the
  browser. Until then the page can show *Loading game for the first time…*. It takes
  a minute or two.
- Check signed out (for example `curl` the page). The game frame should point at
  `html-classic.itch.zone/html/<upload>-<build>/index.html`, and that build's
  `assets/index-*.js` should contain `itch-<sha>` for the commit you pushed.
  Then run the [check-list](#check-inside-the-embed).

### If a second upload ever needs to replace the live one

This happened once, on 2026-12-16, when butler's `html5` upload replaced the hand
upload. The obvious steps (push hidden, tick, delete, unhide) didn't work, so here
is what did.

`butler push … --hidden` to a new channel gave an upload that was **hidden and
already ticked to play in the browser**. The Edit game page shows the *played in the
browser* box only for uploads that aren't hidden, and the hide box only for uploads
that don't play in the browser. So it showed neither, and the upload couldn't be
unhidden from the page. (butler accepts `--hidden` only on a channel's first push.)

What worked:

1. Press **Save** on Edit game without changing anything. This cleared both flags on
   the new upload: it was then visible, as a download, and not played in the browser.
2. Tick *This file will be played in the browser* on the new upload. That unticks
   the old one. Save. The page now plays the new upload.
3. Delete the old upload.

Between steps 1 and 3, the public page listed an extra zip as a download, but the
game stayed playable throughout. A push without `--hidden` wasn't tried.
