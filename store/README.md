# Publishing files

Everything here is ready to upload to itch.io and GitHub.

## Files

| File | Use |
| --- | --- |
| `cover.png` (1260×720) | GitHub README banner |
| `cover-itch.png` (1260×1000) | itch.io cover image (itch crops covers to 630×500, so this taller version keeps the whole title and phone) |
| `social-preview.png` (1280×640) | GitHub social preview (Repo Settings → Social preview) |
| `background.png` (1920×1080) | itch.io page background (dark graveyard night scene) |
| `screenshots/01-gameplay.png` | 5×5 game in progress, Easy |
| `screenshots/02-solved.png` | Win panel with confetti |
| `screenshots/03-9x9.png` | Hard 9×9 board |
| `screenshots/04-explain.png` | Explain hint panel |
| `screenshots/05-newgame.png` | New Game panel |
| `itch-page.md` | Copy-paste text for the itch.io project page, with the AI disclosure |
| `github-release.md` | Copy-paste text for the GitHub release, with the AI disclosure |

All screenshots are 780×1688 and show the final darker block textures.

The APK to upload is `Skulldoku.apk` in the project root (457,444 bytes). Keep `android/debug.keystore` private and backed up; it is ignored by git and must sign every future update.

## itch.io

The project is live at https://grymmest-gaming.itch.io/skulldoku (published 20 December 2026).

What the live page uses:

- Title, tagline and description from `itch-page.md`.
- Genre **Puzzle**; tags: logic, skull, dark, offline, brain-training, casual, spooky (itch does not need "puzzle" or "android" as tags).
- Kind **Downloadable**, status **Released**, price **$0 or donate** (free download with an optional donation; suggested amount $2.00), with the **Android** platform ticked on the `Skulldoku.apk` upload.
- Cover: `store/cover-itch.png` (1260×1000). Screenshots: the five files in `store/screenshots/`.
- Page theme: colors BG `#0d0a17`, BG 2 `#161022`, text `#ece6f5`, link `#f1c40f`, with `store/background.png` (Repeat Both, Align Center).
- Metadata: input Touchscreen and Mouse; average session "A few minutes".
- Generative AI disclosure: **Yes**, with **Graphics**, **Text & Dialog**, **Code** and **Sound** ticked, plus the statement from `itch-page.md`.
- Download & install instructions: the short install steps from `itch-page.md`.

To change the page: sign in at itch.io, open the dashboard and edit the Skulldoku project.

## GitHub: step by step

The repository is live at https://github.com/GrymmestGaming/Skulldoku with release `v1.0.0`.

1. The source is pushed to `main` in the public repo `GrymmestGaming/Skulldoku`.
2. Release tag `v1.0.0`, title "Skulldoku v1.0.0 — first release", notes from `github-release.md`.
3. `Skulldoku.apk` is attached to the release.
4. To set the social preview: open the repo **Settings → Social preview** and upload `store/social-preview.png`.
