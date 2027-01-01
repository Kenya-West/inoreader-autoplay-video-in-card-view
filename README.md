# Autoplay Telegram videos in Inoreader cards

Select a video card from a Telegram RSS-Bridge feed in **Cards** view (shortcut **4**). Press **Enter** to move the looping video into the article preview and **Esc** to return it to the card. Only one player runs at a time. Selecting another card or hiding the tab stops the preview.

The script requests the selected public post’s embed directly from `t.me` without cookies. It plays the video from Telegram’s CDN and keeps the cover in place if playback is unavailable. With reduced motion enabled the player waits for you to start it.

## Sound and volume

Videos start with **sound on at 65% volume**. On Inoreader, open the **Tampermonkey** menu and choose **Turn autoplay sound off/on** or **Set autoplay volume** (0–100%). These settings apply to the current video and are saved for future previews. The player’s own controls change only the current video.

If your browser blocks autoplay with sound, the video starts muted instead. Use the player controls to unmute it.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. [Install the userscript from Greasy Fork](https://greasyfork.org/en/scripts/493965-inoreader-autoplay-video-in-card-view).
3. Reload [Inoreader](https://www.inoreader.com/) and switch a feed to **Cards**.

Use the Greasy Fork installation for automatic updates. If you already have a
separate copy from another source, disable it before installing this one.

## Develop

Use Bun 1.3.5 and Node.js 22 or newer. The browser tests use a temporary
Chromium profile with Tampermonkey and a local fixture, not your account.

```sh
bun install --frozen-lockfile
bun run test
bun run build
```

Edit `src/index.ts` for behavior and `userscript.json` for the userscript
header. The build produces `dist/inoreader-autoplay-video-in-card-view.user.js`.
Only source files are tracked; the compiled script is a release asset.

For live testing, run `bun run dev https://www.inoreader.com/all_articles`
and sign in to the separate development browser. Run `bun run stop` when done.

## Release

Bump `version` in `package.json`, commit, and push the tested revision to
`main`. Tag that commit with the matching version:

```sh
tag="v$(node -p "require('./package.json').version")"
git tag "$tag"
git push origin "$tag"
```

[GitHub Actions](.github/workflows/release.yml) checks the tag, runs the
browser tests, and publishes the readable bundle to GitHub Releases.
Keep the asset filename unchanged: the Greasy Fork listing syncs from the
[latest release asset](https://github.com/Kenya-West/inoreader-autoplay-video-in-card-view/releases/latest/download/inoreader-autoplay-video-in-card-view.user.js)
via a GitHub release webhook. Greasy Fork supplies its own update URLs.
Verify the published version with `bun run release verify --id 493965`.

[MIT license](LICENSE)
