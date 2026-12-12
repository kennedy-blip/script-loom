#!/usr/bin/env bash
# Run a signed release, without a data connection, on a clean SDK 34 emulator.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-34;google_apis;x86_64'
sdkmanager --install 'emulator' "$image" >/dev/null
avdmanager create avd -n Loom -k "$image" --device pixel_6 --force <<<no
adb start-server
emulator -avd Loom -no-window -noaudio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none >"$RUNNER_TEMP/loom-emulator.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for attempt in $(seq 1 120); do
  if ! kill -0 "$pid" 2>/dev/null || [[ $attempt = 120 ]]; then
    tail -20 "$RUNNER_TEMP/loom-emulator.log" | while read -r line; do echo "::error title=Emulator startup::${line:0:360}"; done
    exit 1
  fi
  if [[ $(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r') == 1 ]]; then break; fi
  sleep 2
done
adb shell input keyevent 82
adb shell svc wifi disable
adb shell svc data disable
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
if ! ci/gradle.sh :app:connectedReleaseAndroidTest; then
  adb logcat -d -s AndroidRuntime Capacitor Capacitor/Console TestRunner chromium | tail -160
  adb logcat -d -s AndroidRuntime Capacitor/Console TestRunner | grep -E 'Error|Exception|failed' | tail -10 | while read -r line; do echo "::error title=Device test::${line:0:360}"; done
  exit 1
fi
