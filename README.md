# ScriptLoom

Write a screenplay, rehearse its dialogue, and read it through a teleprompter. The same Svelte 5 / JavaScript studio runs as an offline web app and inside a Capacitor 6 Android app. **No account or cloud project is required to write, prompt, export, or play the bundled voices.**

## Try it

Use Node 22 LTS, npm, and Python 3.12 with the standard library (including `zlib`). Set `PYTHON` to the interpreter path if it isn't `python3`.

```sh
npm ci
npm run dev
```

Open the address printed by Vite in a current browser. Microphone, camera, service worker, and Web Crypto features require a secure context (HTTPS or local development). For offline use, run a production build instead:

```sh
npm run build
npm run preview
```

Wait for **Studio settings → Ready offline** before disconnecting. The first install includes a roughly 21.5 MB English voice engine. The service worker caches the app, fonts, workers, voices, and signed starter package, **not** your drafts or API responses. Development mode doesn't install it. Use the same browser profile and origin when you return. The desktop preview, development server and installed Android app have separate vaults.

### Your first take

1. **Write.** Start on the included excerpt or open the title menu → **New screenplay**. On a phone, tap the page to type; the top-right menu holds file and studio actions. Try a heading such as `EXT. STATION - NIGHT`, Enter, an action sentence, Enter, Tab, a character's name, Enter, and a line of dialogue. Shift+Enter inserts a single break. Tab / Shift+Tab cycle element types. Ctrl or ⌘ with B, I, U, Z and Shift+Z formats, undoes and redoes.
2. **Structure.** Use **Scenes** to jump or reorder, **Cast** for dialogue shares, and **Beats** for the 15-beat timing chart, stripboard and breakdown. **Screenplay studio** exposes Fountain source, notes and dual dialogue; pair adjacent speeches there or end the second cue with `^`. **Revisions** freezes a snapshot and marks changed lines on the selected paper color.
3. **Rehearse.** **Table Read → Stereo cast** runs four local Flite voices, with pitch, speed and stereo pan. Mute a role to leave time for your own lines. Browser device voices, when available, play in the center. Android background read-aloud uses the system TTS engine, not the stereo worker.
4. **Prompt.** Switch to **Prompt** to start at 180 WPM. Space toggles playback; ↑ / ↓ change WPM, ← / → step through the text, Home resets, Esc exits. Tap the glass to pause or drag to scrub. Adjust speed, text size, margins, guide and mirrors under **Reading settings**. Live Stage enters full screen. Bluetooth pedals and gamepad controls are described in the [verification guide](docs/verification.md).
5. **Keep a copy.** **Vault** imports Fountain, plain text and supported Final Draft XML. **Export** writes Letter PDF, Fountain or FDX. PDF uses built-in WinAnsi Courier: for scripts with characters outside that encoding, keep a Unicode Fountain or project copy. FDX is a screenplay interchange format, not a lossless backup of every application-specific feature.

The Standard, Pro and Admin selector is a **local feature switch**, not account authorization. Pro enables beat planning, revision passes and speech sync. Admin adds an inspector with JavaScript/Python golden checks, pagination, recognition windows, timings, source audit and queued sync attempts. All tiers are available locally.

## Privacy, copies and pairing

- The `ScriptLoom` IndexedDB vault has five stores: `screenplays`, `scenes`, `characters`, `revisions` and `settings`. A tab can journal its latest pending edit in session storage during reload. Neither is a substitute for a backup. Clearing site data, changing origins or uninstalling can remove your work.
- **Export → Share project** creates a portable `.loom` file, `SCRIPT-LOOM://v1:` code, or sequence of QR frames. **Vault → Import code** opens a separate copy with new IDs. These copies include notes, title information, beat tags, cast settings and revisions. They are compressed, **not encrypted**. Anyone with a copy can read it. The studio encodes and decodes locally; the optional `/api/share` resolver is not used by this flow.
- **Vault → Link devices** creates a private *editing* key instead. Pair only with someone you trust. The browser encrypts snapshots using AES-256-GCM and sends a SHA-256 address and ciphertext to `/api/sync`. Independent scene edits merge; competing edits to the **same** scene resolve by hybrid logical clock, not character-by-character collaboration. Disconnecting stops this device's future updates; it does not revoke a shared key or erase the remote packet.
- **Studio announcements** come from the external [Home Beacon](https://home-beacon.vercel.app) client loaded by `index.html` with a public project ID and publishable key. While the studio is open it checks for notices about once a minute, records a lightweight check-in, and offers a *Home Beacon* pill with the neighborhood panel, feedback form and maintenance screen. Announcement text, the checker's request address and the service's own records are held by that service; your screenplay is never included. The remote script is not part of the offline cache and the notices stay clear of the toolbar, dock and status bar. The Android app loads the same shell, so it shows the same notices while online.
- Speech sync is opt-in. Browser recognition and some system voices may contact their providers. ScriptLoom doesn't save recordings. If transcription isn't available, the Web Audio level meter can follow speech volume. If mic access is denied, manual WPM scrolling remains available. A simulated stream is labeled, not evidence of physical microphone accuracy.

### Optional hosting

`vercel.json` builds the Vite site and routes `GET /api/parity` and `POST /api/share` to the Python handler. `api/sync.js` is a separate Node endpoint. A static deployment can still edit and export without these endpoints. Vite dev and preview provide the same routes, using a **temporary in-memory** pairing store that resets on restart.

For persistent pairing, apply [`scripts/sync.sql`](scripts/sync.sql) to a dedicated Supabase project and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` **only on the server**. Never put service keys in `VITE_*`, the app package or Git. Without those variables the hosted sync endpoint returns 503; drafts stay local. The mailbox has no account system or public listing. Add deployment-level rate limits, storage quotas and a retention policy before opening it to public traffic. Android users enter the same trusted HTTPS studio origin when pairing, or the builder can prefill it with `VITE_STUDIO_ORIGIN` at web build time.

## Android · 1.0.0-build.61

[Full Android APK](https://github.com/kennedy-blip/script-loom/releases/download/v1.0.0-build.61/scriptloom.apk) · [Starter APK](https://github.com/kennedy-blip/script-loom/releases/download/v1.0.0-build.61/scriptloom-bootstrap.apk) · [Checksums](https://github.com/kennedy-blip/script-loom/releases/download/v1.0.0-build.61/SHA256SUMS) · [Release notes](https://github.com/kennedy-blip/script-loom/releases/tag/v1.0.0-build.61)

**Test release:** The full APK uses a one-build signing key. Export your drafts before switching builds. A different signature can require an uninstall, which removes the local vault.

| Package | Purpose |
| --- | --- |
| `scriptloom.apk` · `com.scriptloom.app` | Full bundled studio, offline voices, native volume-key speed control, screen management, document picker and Android TTS service. |
| `scriptloom-bootstrap.apk` · `com.scriptloom.app.bootstrap` | Separate, permission-free single-draft scratchpad and scrolling prompter. It **does not** contain or migrate the studio vault. |

**Android download** checks the [versioned releases](https://github.com/kennedy-blip/script-loom/releases) for the full package and its SHA-256 before offering it. With no verified release available, the web app can still reconstruct the signed bootstrap offline. Its QR download link needs network access on the receiving phone. The [build workflow](https://github.com/kennedy-blip/script-loom/actions/workflows/build-and-bundle-apk.yml) also retains each successful build's `Android-packages` artifact for three days. Extract the archive, verify `SHA256SUMS`, and choose `scriptloom.apk`, **not** the instrumentation `test.apk`.

To build locally, install JDK 17, Android SDK platform 34 and build tools 34.0.0. Set `ANDROID_HOME` or `android/local.properties`, then:

```sh
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
# Output: app/build/outputs/apk/release/app-release.apk
```

Minimum Android API 24, target 34. Use a current Android System WebView. The app loads bundled files rather than a remote studio URL. Repeat the web build and Capacitor sync after web changes. The local release variant uses the debug signing configuration unless `LOOM_KEYSTORE` (absolute path), `LOOM_STORE_PASSWORD`, `LOOM_KEY_ALIAS` and `LOOM_KEY_PASSWORD` are set. See [release verification](docs/verification.md#android-packages-and-release-gates) before distributing or updating it.

## Checks

```sh
npm run guard                    # fail on TypeScript source/config or Svelte TS scripts
npm test                         # engines, parity, PDF, sharing, sync and controls
npm run build
npx playwright install chromium  # or set CHROMIUM_PATH to an installed Chrome
npm run test:browser             # starts an isolated production preview
```

For `npm run bench`, start `npm run preview -- --strictPort` in another terminal after building. `LOOM_TEST_ORIGIN` overrides the default preview origin for the browser tests and benchmarks. The [verification guide](docs/verification.md) documents the measurements, acceptance cases, and remaining physical-device checks.

## Source map and credits

- [`src/routes/+page.svelte`](src/routes/+page.svelte) and [`src/lib/components`](src/lib/components): studio shell, editor, rehearsal and download surfaces. [`src/shaders`](src/shaders) contains the WebGL2 projector and eye-line shaders.
- [`src/lib/engines`](src/lib/engines) and [`python_script`](python_script): matching parser, page planner, word tracker and beat calculations. [`src/lib/editor`](src/lib/editor) maps paper glyphs to source and schedules worker analysis. [`src/lib/db`](src/lib/db) owns the vault and sync queue.
- [`android/app`](android/app) and [`android/bootstrap`](android/bootstrap): full Capacitor host and standalone starter. Build outputs, signing keys and generated native copies are excluded from Git.
- The removable starter is an adaptation of dialogue from the 1968 public-domain film *Night of the Living Dead* (George A. Romero and John A. Russo), with newly written scene directions, not a facsimile of the shooting script. [Dialogue reference](https://github.com/kitschpatrol/benshi-organ/blob/main/data/horror/Night%20of%20the%20Living%20Dead.txt).
- Runtime licenses are copied to `dist/licenses/`, including Courier Prime, Inter, Lucide, Capacitor, Svelte, jsQR, QR Code Generator, WASI shim and [Carnegie Mellon Flite](public/licenses/flite.txt).
