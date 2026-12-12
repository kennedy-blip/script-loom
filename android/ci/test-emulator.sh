#!/usr/bin/env bash
# Run a release build, without a data connection, on a clean SDK 34 emulator.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-34;google_apis;x86_64'
sdkmanager --install 'platforms;android-34' 'build-tools;34.0.0' 'emulator' "$image" >/dev/null
avdmanager create avd -n Loom -k "$image" --device pixel_6 --force <<<no
emulator -avd Loom -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -no-metrics >"$RUNNER_TEMP/loom-emulator.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
if ! timeout 300 bash -c 'adb wait-for-device; until [[ "$(adb shell getprop sys.boot_completed | tr -d "\r")" == 1 ]]; do sleep 2; done'; then
  tail -80 "$RUNNER_TEMP/loom-emulator.log"; exit 1
fi
adb shell input keyevent 82
adb shell svc wifi disable
adb shell svc data disable
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
if ! ./gradlew :app:connectedReleaseAndroidTest --stacktrace; then
  adb logcat -d -s AndroidRuntime Capacitor Capacitor/Console TestRunner chromium | tail -160
  exit 1
fi
