# Skulldoku

![Skulldoku — a skull logic puzzle](store/cover.png)

A dark, fully offline skull logic puzzle for Android.

Place one skull in each coloured region. No two skulls can share a row or column, and no two skulls can touch, not even diagonally. Every puzzle has one solution, and you never need to guess.

**[Download Skulldoku.apk](../../releases/latest)** · Free · Android 7.0 or newer · 447 KB

<p>
  <img src="store/screenshots/01-gameplay.png" width="220" alt="Medium 6×6 game in progress">
  <img src="store/screenshots/02-solved.png" width="220" alt="Win panel with confetti">
  <img src="store/screenshots/03-9x9.png" width="220" alt="Hard 9×9 board">
</p>
<p>
  <img src="store/screenshots/04-explain.png" width="220" alt="Explain hint panel">
  <img src="store/screenshots/05-newgame.png" width="220" alt="New Game panel">
</p>

## Features

- Three difficulties (**Easy**, **Medium**, **Hard**) on 5×5 to 9×9 boards. Each puzzle is generated fresh and has exactly one solution.
- 3 candles at the start of every level. A wrong skull costs one candle.
- Four hint tools: **Fire Demon**, **Explain**, **Reveal** and **Undo**. Start with 3 of each.
- **Explain** gives you a cell and the rule reason, checked against the puzzle solution.
- Wins earn up to 3 hints by time and mistakes: Fire Demon first, then Explain, then Reveal. Every 3 solved puzzles give 1 more undo hint.
- Score for every win, with a lifetime total and a best score and best time for each difficulty and size.
- **New Game** opens the difficulty and size picker. **Restart** replays the same puzzle.
- Wrong skulls cannot be undone, and candles never come back. The timer pauses while a panel is open or the app is in the background.
- Win screen with confetti, and a small surprise on the logo.
- Fully offline: no internet permission, no ads, no in-app purchases, no tracking.

## How to play

- Tap a cell once: place a tombstone.
- Tap the same cell again: clear it.
- Double-tap a cell: place a skull.
- Or pick the skull tool and tap once.

Place exactly one skull in each coloured region, with only one skull in every row and every column. Skulls cannot touch, not even diagonally.

## Hints, undo and score

- Each hint button uses 1 of its own kind. Explain is free if there is nothing to explain.
- A win gives up to 3 hints. The time limits for 3 / 2 / 1 hints are 0:30 / 1:00 / 1:30 on Hard 5×5, plus 10 seconds for each extra row. Medium adds 30 seconds and Easy adds 60 seconds. Each wrong skull takes 1 hint off the reward.
- Hints come in this order: Fire Demon; Fire Demon + Explain; Fire Demon + Explain + Reveal.
- Every 3 solved puzzles give 1 undo hint. Undo never removes a wrong skull and never gives back a candle.
- Score: base 600 Easy, 800 Medium, 1000 Hard. Lose 10 points for each second over the first time limit (up to 600), 100 for each wrong skull, and 100 for each hint or undo used. A solved puzzle always gives at least 100 points.

## Install the Android app

1. Open the [latest release](../../releases/latest) and download `Skulldoku.apk`.
2. Open the file on your phone. Allow installs from this source when Android asks.
3. If Android says "unsafe app blocked", tap **More details** → **Install anyway**.

The APK is built for Android 7.0 (API 24) and newer.

## Run in a browser

Open `index.html` in any modern browser, or serve this folder with a static web server, for example:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000/`. Everything runs locally. There are no modules and no network calls.

## Build the Android app

The build script runs on Windows in Git Bash and uses the Windows tools from the Android SDK build-tools. The APK is built without Gradle, using `aapt2`, `javac`, `d8`, `zipalign` and `apksigner`.

You need:
- Windows with Git Bash
- Python (for zipping the dex file)
- JDK 17
- Android SDK platform 34
- Android build-tools 34.0.0

Set `JAVA_HOME` and `ANDROID_HOME` first, then run from the project root:

```sh
bash android/build.sh
```

`build.sh` copies the web files into `android/app/src/main/assets/www` (a temporary copy, not committed), compiles the WebView wrapper, signs the APK and writes `Skulldoku.apk` to the project root.

The signing key `android/debug.keystore` is private and is not in this repository. Keep your copy safe and backed up. Every update must be signed with the same key, or phones will refuse to install it over an older version. If the key file is missing, `build.sh` creates a new key, and that new key cannot update the released APK.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Game screen, styles and all game logic |
| `puzzle.js` | Puzzle generator, solver and hint engine |
| `fonts.css` | Embedded fonts (Creepster and Nunito) |
| `img/` | Skull tiles, hint icons, textures and logo |
| `audio/` | Error buzz and logo sound |
| `android/` | Android WebView wrapper and build script |
| `store/` | Cover image, banner, background, screenshots and store listing copy |
| `test.js` | Puzzle generator and hint engine tests (`bun test.js`) |

## Credits

Made by **Grymmest Gaming**.

### AI disclosure

Skulldoku was made with AI help:

- **Code and game text:** written with an AI coding assistant (Freebuff) from Grymmest Gaming's design and direction.
- **Artwork:** some skull and Fire Demon art was first generated with AI image tools, then cut out and edited. Block textures, tombstones, icons and the layout were made with original code and hand edits. The Grymmest Gaming logo is Grymmest Gaming's own.
- **Sound:** the two sound files were made with AI tools, then edited in this project. The other sound effects are generated in code written with an AI coding assistant.

The fonts Creepster and Nunito are used under the SIL Open Font License 1.1; see [FONT-LICENSE](FONT-LICENSE).

## License

Skulldoku is free to download and play. See [LICENSE](LICENSE). You may not copy, change, republish, sell or reuse the code, images or sounds without written permission from Grymmest Gaming. The font licenses are in [FONT-LICENSE](FONT-LICENSE).
