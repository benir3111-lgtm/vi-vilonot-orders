#!/bin/bash
# build.sh <תיקייה: app|fake> <קובץ יעד> <מפתח p12> <סיסמה> [server.txt] · בונה APK בלי Gradle, רק עם הכלים של אנדרואיד
set -euo pipefail
cd "$(dirname "$0")"; D=$1; OUT=$2; KEY=$3; PASS=$4; SRV=${5:-}
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9]* | sort -V | tail -1); JAR=$(ls "$ANDROID_HOME"/platforms/android-3[45]/android.jar | tail -1)
T=$(mktemp -d); mkdir -p "$T/c" "$T/a" "$T/d"; RES=()
if [ -d "$D/res" ]; then "$BT/aapt2" compile --dir "$D/res" -o "$T/res.zip"; RES=("$T/res.zip"); fi
if [ -n "$SRV" ]; then cp "$SRV" "$T/a/server.txt"; fi
"$BT/aapt2" link -I "$JAR" --manifest "$D/AndroidManifest.xml" -A "$T/a" --min-sdk-version 28 --target-sdk-version 34 --version-code "${CODE:-1}" --version-name "1.${CODE:-1}" -o "$T/u.apk" "${RES[@]}"
javac -encoding UTF-8 -source 11 -target 11 -Xlint:-options -cp "$JAR" -d "$T/c" "$D"/src/*.java
"$BT/d8" --release --min-api 28 --lib "$JAR" --output "$T/d" $(find "$T/c" -name '*.class')
(cd "$T/d" && zip -q "$T/u.apk" classes.dex)
"$BT/zipalign" -f 4 "$T/u.apk" "$T/z.apk"
"$BT/apksigner" sign --ks "$KEY" --ks-type pkcs12 --ks-pass "pass:$PASS" --out "$OUT" "$T/z.apk"
"$BT/apksigner" verify --print-certs "$OUT" | head -3; "$BT/aapt2" dump badging "$OUT" | grep -E "^package|permission"
