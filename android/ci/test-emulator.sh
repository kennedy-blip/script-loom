#!/usr/bin/env bash
# Run a signed release, without a data connection, on a clean SDK 34 emulator.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
# Keep cmdline-tools and the emulator on the same explicit AVD home. They
# otherwise disagree about XDG_CONFIG_HOME on recent Ubuntu runner images.
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
mkdir -p "$ANDROID_AVD_HOME"
image='system-images;android-34;google_apis;x86_64'
sdkmanager --install 'emulator' "$image" >/dev/null
avdmanager create avd --name loom --package "$image" --path "$ANDROID_AVD_HOME/loom.avd" --force <<<no
if [[ ! -e "$ANDROID_AVD_HOME/loom.avd/config.ini" ]]; then
  echo "::error::AVD config missing after creation"; exit 1
fi
printf 'avd.ini.encoding=UTF-8\npath=%s/loom.avd\ntarget=android-34\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/loom.ini"
emulator -list-avds
adb start-server
emulator -avd loom -no-window -noaudio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none >"$RUNNER_TEMP/loom-emulator.log" 2>&1 &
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
adb shell wm size 720x1280
adb shell wm density 300
adb shell input keyevent 82
adb shell svc wifi disable
adb shell svc data disable
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
if ! ci/gradle.sh :app:connectedReleaseAndroidTest; then
  adb logcat -d -s AndroidRuntime Capacitor Capacitor/Console TestRunner chromium | tail -160
  adb logcat -d -s StudioTest chromium:E AndroidRuntime Capacitor/Console TestRunner | grep -E 'StudioTest|Error|Exception|failed|chromium|Capacitor/Console|StudioInstrumentedTest.kt:' | tail -25 | while read -r line; do echo "::error title=Device test::${line:0:360}"; done
  exit 1
fi
