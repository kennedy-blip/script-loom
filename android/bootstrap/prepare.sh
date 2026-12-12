#!/usr/bin/env bash
# Regenerate the small signed components only after changing the bootstrap.
# Requires SDK 34 build tools, JDK 17, Kotlin 1.9, Node 22, and unzip.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
platform=${ANDROID_JAR:-"${ANDROID_HOME:?}/platforms/android-34/android.jar"}
kotlinc -jvm-target 1.8 -Xno-param-assertions -Xno-call-assertions -Xno-receiver-assertions \
  android/bootstrap/BootstrapActivity.kt -classpath "$platform" -d "$work/entry.jar"
d8 --min-api 24 --lib "$platform" --output "$work" "$work/entry.jar"
aapt2 compile android/app/src/main/res/drawable/slate.xml -o "$work/icons.zip"
aapt2 link -o "$work/app.zip" -I "$platform" --manifest android/bootstrap/AndroidManifest.xml "$work/icons.zip"
unzip -q "$work/app.zip" -d "$work"
node scripts/pack-bootstrap.js "$work" unsigned
if [[ -z ${BOOTSTRAP_KEYSTORE:-} ]]; then
  # A local scratch build never uses the full application's signing identity.
  export BOOTSTRAP_KEYSTORE="$work/local.jks"
  export BOOTSTRAP_PASSWORD
  BOOTSTRAP_PASSWORD=$(openssl rand -hex 24)
  keytool -genkeypair -keystore "$BOOTSTRAP_KEYSTORE" -storepass:env BOOTSTRAP_PASSWORD -alias bootstrap \
    -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=ScriptLoom Bootstrap'
fi
apksigner sign --ks "$BOOTSTRAP_KEYSTORE" --ks-pass env:BOOTSTRAP_PASSWORD --ks-key-alias bootstrap \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled false --v4-signing-enabled false \
  --out "$work/signed.apk" "$work/unsigned.apk"
apksigner verify --verbose "$work/signed.apk"
node scripts/pack-bootstrap.js "$work" signed
