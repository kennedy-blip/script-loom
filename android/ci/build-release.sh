#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Keep signing material out of the checkout, artifacts, Gradle cache and logs.
export LOOM_KEYSTORE="$RUNNER_TEMP/loom.jks"
trap 'rm -f "$LOOM_KEYSTORE"' EXIT
if [[ -n ${LOOM_KEYSTORE_BASE64:-} ]]; then
  printf '%s' "$LOOM_KEYSTORE_BASE64" | base64 -d > "$LOOM_KEYSTORE"
  echo 'temporary=false' >>"$GITHUB_OUTPUT"
else
  # A disposable build key is never described as a production signing key.
  export LOOM_KEY_ALIAS=scriptloom LOOM_STORE_PASSWORD LOOM_KEY_PASSWORD
  LOOM_STORE_PASSWORD=$(openssl rand -hex 32)
  LOOM_KEY_PASSWORD=$LOOM_STORE_PASSWORD
  keytool -genkeypair -alias "$LOOM_KEY_ALIAS" -keyalg RSA -keysize 3072 -validity 10000 \
    -keystore "$LOOM_KEYSTORE" -storepass:env LOOM_STORE_PASSWORD -dname 'CN=ScriptLoom CI preview'
  echo 'temporary=true' >>"$GITHUB_OUTPUT"
fi
unset LOOM_KEYSTORE_BASE64
ci/gradle.sh assembleRelease :app:assembleReleaseAndroidTest
mkdir -p "$RUNNER_TEMP/packages"
cp app/build/outputs/apk/release/app-release.apk "$RUNNER_TEMP/packages/scriptloom.apk"
cp app/build/outputs/apk/androidTest/release/app-release-androidTest.apk "$RUNNER_TEMP/packages/test.apk"
cp ../dist/scriptloom-bootstrap.apk "$RUNNER_TEMP/packages/"
cd "$RUNNER_TEMP/packages"
export PATH="$ANDROID_HOME/build-tools/34.0.0:$PATH"
for apk in *.apk; do apksigner verify --verbose "$apk"; done
for apk in scriptloom*.apk; do
  aapt2 dump badging "$apk" > "$RUNNER_TEMP/badging"
  head -n 4 "$RUNNER_TEMP/badging"
  grep -q "targetSdkVersion:'34'" "$RUNNER_TEMP/badging"
  grep -q "versionName='1.0.0-build.61'" "$RUNNER_TEMP/badging"
  zipalign -c 4 "$apk"
done
sha256sum scriptloom*.apk | tee SHA256SUMS
