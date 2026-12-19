#!/usr/bin/env bash
# Build Skulldoku.apk without Gradle (aapt2 + javac + d8 + zipalign + apksigner).
# Runs on Windows in Git Bash and uses the Windows tools from the Android SDK.
# Needs: JDK 17, Android SDK platform 34, build-tools 34.0.0, Python (for zipping the dex file).
# Set ANDROID_HOME and JAVA_HOME first.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID="$ROOT/android"
SDK="${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK folder}"
JDK="${JAVA_HOME:?Set JAVA_HOME to your JDK 17 folder}"
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
OUT="$ROOT/Skulldoku.apk"
BUILD="$ANDROID/build"

export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"

if [ ! -f "$PLATFORM" ]; then
  echo "Android platform 34 not found at $PLATFORM" >&2
  exit 1
fi

echo "== 1. Copy web files to assets =="
ASSETS="$ANDROID/app/src/main/assets/www"
rm -rf "$ASSETS"
mkdir -p "$ASSETS"
for f in index.html styles.css fonts.css puzzle.js app.js; do
  cp "$ROOT/$f" "$ASSETS/$f"
done
cp -r "$ROOT/img" "$ASSETS/img"
if [ -d "$ROOT/audio" ]; then
  cp -r "$ROOT/audio" "$ASSETS/audio"
fi

echo "== 2. Compile resources =="
rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex"
"$BT/aapt2.exe" compile --dir "$ANDROID/res" -o "$BUILD/res.zip"

echo "== 3. Link resources and assets =="
"$BT/aapt2.exe" link \
  -o "$BUILD/base.apk" \
  -I "$PLATFORM" \
  --manifest "$ANDROID/AndroidManifest.xml" \
  -R "$BUILD/res.zip" \
  -A "$ANDROID/app/src/main/assets" \
  --java "$BUILD/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code 1 \
  --version-name 1.0

echo "== 4. Compile Java =="
javac --release 8 -Xlint:-options \
  -classpath "$PLATFORM" \
  -d "$BUILD/classes" \
  "$ANDROID/src/com/skulldoku/app/MainActivity.java" \
  "$BUILD/gen/com/skulldoku/app/R.java"

echo "== 5. Dex =="
"$BT/d8.bat" --release --lib "$PLATFORM" --output "$BUILD/dex" "$BUILD/classes/com/skulldoku/app"/*.class

echo "== 6. Add classes.dex and zip-align =="
python - "$BUILD/base.apk" "$BUILD/dex/classes.dex" "$BUILD/raw.apk" <<'PY'
import shutil, sys, zipfile
src, dex, dst = sys.argv[1], sys.argv[2], sys.argv[3]
shutil.copyfile(src, dst)
with zipfile.ZipFile(dst, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
PY
"$BT/zipalign.exe" -f -p 4 "$BUILD/raw.apk" "$BUILD/aligned.apk"

echo "== 7. Sign =="
KEYSTORE="$ANDROID/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  echo "No signing key found. Creating a new debug keystore. Keep it safe and backed up: updates must be signed with the same key."
  keytool -genkeypair -keystore "$KEYSTORE" -storepass android -alias androiddebugkey \
    -keypass android -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US"
fi
"$BT/apksigner.bat" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --v4-signing-enabled false --out "$OUT" "$BUILD/aligned.apk"

echo "== 8. Verify =="
"$BT/apksigner.bat" verify --verbose --print-certs "$OUT"
echo "Built: $OUT"
