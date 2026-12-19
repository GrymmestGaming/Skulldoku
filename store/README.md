# Publishing files

Everything here is ready to upload to itch.io and GitHub.

## Files

| File | Use |
| --- | --- |
| `cover.png` (1260×720) | itch.io cover image and GitHub README banner |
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

## itch.io: step by step

1. Sign in at https://itch.io and open the creator dashboard.
2. Click **Create new project**.
3. Fill the fields from `itch-page.md` (title, tagline, description, genre, tags).
4. Set **Kind of project** to **Downloadable**, tick **Android** under platforms, and set the price to **No payments** (free).
5. In the **Uploads** box, upload `Skulldoku.apk` and tick **Android** for that file.
6. Upload `store/cover.png` as the cover image and `store/background.png` as the page background.
7. Upload the five files in `store/screenshots/` as screenshots.
8. Open the **Generative AI disclosure** section and answer **Yes** with **Graphics**, **Text & Dialog** and **Code** ticked (not Sound). See `itch-page.md`.
9. Set status to **Released**, then save the page.

## GitHub: step by step

The repository is live at https://github.com/GrymmestGaming/Skulldoku with release `v1.0.0`.

1. The source is pushed to `main` in the public repo `GrymmestGaming/Skulldoku`.
2. Release tag `v1.0.0`, title "Skulldoku v1.0.0 — first release", notes from `github-release.md`.
3. `Skulldoku.apk` is attached to the release.
4. To set the social preview: open the repo **Settings → Social preview** and upload `store/social-preview.png`.
