# Build 61 · Verification guide

Run checks against a fresh production build. Use a disposable browser profile or the isolated Playwright contexts, not a working writer's vault. [Setup and commands](../README.md#checks).

[Android and Chrome acceptance at `6cba621`](https://github.com/kennedy-blip/script-loom/actions/runs/48923966027) passed the build, web and device jobs. In particular, [the emulator job](https://github.com/kennedy-blip/script-loom/actions/runs/48923966027/job/150470268314) injected an Android touchscreen tap and key event, checked volume-key speed adjustments without changing system media volume, and opened the exported PDF. This was an Android 14 emulator, not a physical handset.

## Repeatable tests

| Area | What to verify | Where |
| --- | --- | --- |
| Studio shell | Four themes; desktop and phone layouts; Standard gates; Admin Inspector; Live Stage entered from Prompt; no active WebGL renderer in Eco-Glass | [`studio.spec.js`](../tests/browser/studio.spec.js) |
| Announcements | A simulated active banner keeps Prompt, the phone menu and the toolbar clickable and gives its row back on dismissal; the Home Beacon pill sits above the phone dock, hides while its panel or maintenance screen is open, and leaves the Back to desktop control reachable | [`studio.spec.js`](../tests/browser/studio.spec.js) |
| Engine parity | Compare the JavaScript and Python results as objects and serialized JSON, excluding machine-dependent runtime timings | [`engines.test.js`](../tests/engines.test.js), [shared vectors](../python_script/tests/golden_vectors.json) |
| Writing | Heading → action → character → dialogue on rows 1, 3, 5, 6; immediate reload; five stores; touch focus; mobile input events; worker interrupted during a 120-page edit | [`studio.spec.js`](../tests/browser/studio.spec.js), [`editor.test.js`](../tests/editor.test.js) |
| Prompting | Manual movement, pause, speed, mirror, denied mic, injected recognition result, word center within 2 px of the guide, analog triggers at different frame rates | [`studio.spec.js`](../tests/browser/studio.spec.js), [`input.test.js`](../tests/input.test.js) |
| Production | Three beat assignments; Blue revision and changed line after reload; two real offline voice buffers with opposite stereo pan; PDF structure, FDX styles and paired dialogue | [`editor.test.js`](../tests/editor.test.js), [`studio.spec.js`](../tests/browser/studio.spec.js), [`portability.spec.js`](../tests/browser/portability.spec.js) |
| Portability | Offline cold reload; QR image decoded by jsQR from a canvas video stream; fresh ID on import; out-of-order QR frames; checksum; two disconnected writers; Capacitor origin and selected HTTPS host simulated via local Playwright routing | [`portability.spec.js`](../tests/browser/portability.spec.js), [`share.test.js`](../tests/share.test.js), [`db.test.js`](../tests/db.test.js) |
| Android | Download and install the same packages the build job signed, disable network, launch the starter and exercise the studio in Android System WebView | [Device workflow](../.github/workflows/android-device.yml), [instrumentation](../android/app/src/androidTest/java/com/scriptloom/app/StudioInstrumentedTest.kt) |

`npm run guard` scans source before the build. `npm test` uses the local Python interpreter and does not require a running server. The browser suite uses a production preview; development mode intentionally has no service worker. The recognition callback and camera input are simulated; the alignment, image decoding, WASM synthesis, Web Audio scheduling, IndexedDB, downloads and service worker are real.

### Inspector reference values

Select **Admin → Admin Inspector** while online with Python available. Each row must say **Match**. An offline client shows **JS only**, not a fabricated Python result. Run `python3 -m python_script.parity` to inspect the reference JSON.

- **Fountain:** the cemetery fixture pairs BARBARA on the left with JOHNNY on the right. A note or boneyard is not printed as speech. The editor separately requests source line locations.
- **Pagination:** US Letter, 12 pt Courier at ten characters per inch; left margin 1.5 in, other margins 1 in, 55 baselines. The 54-line monologue prints 46 lines on page one, `(MORE)` on row 54, then `DR. GRUVER (CONT'D)` on row 1 and eight more lines on page two. The same plan drives paper and PDF; phone reflow preserves page boundaries.
- **Speech:** at most eight normalized words; compare candidate endings from two words behind to twelve ahead. The fox fixture locks to zero-based word 7, target 87.5. The spring integrates acceleration `−4.5 × (position − target) − 3.8 × velocity` before updating position. A fast match and the subsequent smooth visual travel are different measurements.
- **Beats:** tag Catalyst, Midpoint and All Is Lost on pages 14, 48 and 77 of 100. Deviations are +4, −2 and +2 percentage points. The sum of squares is 24; `σ = √(24/3) ≈ 2.8284%`, **EXCELLENT (Tight Structure)**. Untagged beats do not dilute the score. For a target interval, a point inside the interval incurs zero error.

### Timing measurements

Run `npm run bench` with the production preview already running. It types into an isolated copy of the sample, measures IndexedDB transaction completion and the next animation-frame callback, exercises the production worker on 120 pages, and injects a transcript. Worker time excludes message transport and painting. A frame callback is **not** a physical display measurement. The synthetic transcript bypasses capture and transcription latency.

A local Chromium 138 run on the build-61 candidate (1366 × 820, software WebGL2) produced these observations. They are examples, not device performance guarantees:

| Measurement | Median | p95 |
| --- | ---: | ---: |
| Worker analysis, 120 pages, 10 passes | 16.2 ms | 31.3 ms |
| Seed script input to DOM update and layout, 37 keys | 1.7 ms | 5.1 ms |
| Input to next frame callback, 37 keys | 7.3 ms | 14.1 ms |
| Screenplay store write to transaction completion, 37 keys | 8.9 ms | 15.4 ms |
| JavaScript word alignment in Node, 340 samples | 0.03 ms | 0.14 ms |

The observed animation-frame rates were 60/s for the writing view, 58.5/s in Prompt and 56.3/s in Eco Prompt. Prompt was ready in 131 ms. The synthetic match highlighted the word in 8 ms and reached the two-pixel tolerance after 2.48 s of spring motion.

A separate local Lighthouse 12.8.2 performance audit of the production preview, with simulated throttling, measured desktop **100** (LCP 0.49 s, TTI 0.49 s, CLS 0.0002) and mobile **99** (LCP 1.45 s, TTI 1.72 s, CLS 0). These are single lab runs, not field data. The subsequent offline installation downloads additional data, primarily the voice model. To reproduce the audit, run the following against the production preview with Chrome installed:

```sh
npx lighthouse@12.8.2 http://localhost:4173 --only-categories=performance --preset=desktop --output-path=/tmp/loom-desktop.html
npx lighthouse@12.8.2 http://localhost:4173 --only-categories=performance --output-path=/tmp/loom-mobile.html
```

## Android packages and release gates

The [packaging workflow](../.github/workflows/build-and-bundle-apk.yml) runs the browser suite and Android build separately. It checks Android signatures, version names, target SDK and 4-byte alignment. A clean API 34 emulator installs the downloaded bootstrap, full APK and test runner after verifying the two delivery hashes. The test intercepts only the system picker's destination; the application compiles the PDF, writes it through the Android content resolver and opens it with Android's `PdfRenderer`.

- A normal branch build produces a short-lived Actions artifact, **not** a public release. For an authorized release only, the workflow's `publish` input (when available on the default branch) or a `[publish-apk]` push requests publication. All three jobs must pass. The release step publishes the tested files plus `SHA256SUMS` and re-downloads both APKs for comparison. A version tag is not overwritten automatically.
- Production signing is restricted to `main` with `LOOM_KEYSTORE_BASE64`, `LOOM_STORE_PASSWORD`, `LOOM_KEY_ALIAS` and `LOOM_KEY_PASSWORD` available to the build job. Otherwise CI uses a disposable signing key and flags any publication as a **prerelease**. It is not an update channel. Export backups before changing signatures: Android can require an uninstall that removes local drafts.
- The starter is assembled deterministically from precompiled components and a v2 signing block in `src/assets/bootstrap.json`. No signing key is in the browser. The expected build-61 bootstrap is 20,752 bytes, SHA-256 `96cffb5b61b2f2ab1bf62617ceada1c3b03c2e3d963d6607d6a0e18f7be58d69`. Do not use that hash for the full studio.
- Only regenerate the starter after changing its native source or manifest. [`android/bootstrap/prepare.sh`](../android/bootstrap/prepare.sh) needs JDK 17, Kotlin, SDK 34 build tools on `PATH`, `unzip` and Node. Provide a secure `BOOTSTRAP_KEYSTORE` with alias `bootstrap` and `BOOTSTRAP_PASSWORD` for consistent signing. Without it, regeneration uses a disposable key and changes the checksum and identity.

With the release files extracted in one directory and Android build tools on `PATH`:

```sh
sha256sum --check SHA256SUMS
apksigner verify --verbose --print-certs scriptloom.apk
apksigner verify --verbose --print-certs scriptloom-bootstrap.apk
```

## Checks that still need a physical rig or hosted service

- [ ] On a phone with a current WebView, confirm the soft keyboard opens on tap, normal swipes scroll the script, rotation preserves text, and the keyboard doesn't cover the active line.
- [ ] Read ahead and repeat words with a real performer. Check quiet-room and noisy-room acoustic pacing, pauses and denied access. Confirm the microphone stops on exit.
- [ ] Use a beam splitter to check both mirrors. Verify volume keys change WPM by 10 while Prompt is active and return to normal afterward. Test Live Stage with and without optional notification-policy access. Verify the previous Do Not Disturb mode after leaving.
- [ ] Pair a keyboard-style pedal (Enter, PageUp, PageDown by default) or a standard gamepad (A toggles, analog triggers adjust WPM, D-pad moves the guide). Test remapping, repeats and disconnects.
- [ ] Check Android TTS with installed voices, background playback under screen lock, audio focus loss and notification Stop. Listen to the stereo cast through headphones.
- [ ] Scan multipart codes through a physical camera. For long projects, also transfer a `.loom` file and confirm the recipient gets a separate copy.
- [ ] On a provisioned HTTPS deployment, repeat the two-device edit test across a server restart with server-side database credentials. The preview mailbox is not persistent cloud storage.
