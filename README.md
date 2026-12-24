# Stillwater

A quiet fishing game controlled by the rise and fall of your chest. The float moves with you, each full wave draws the fish a little closer, and three waves land a catch. There are nine species to discover. The game gives no bonus for faster, slower or deeper breathing.

![Stillwater title screen with a fisher, their cat and a float on a sunset lake](docs/preview.png)

## Run locally

Use Node.js 20.12 or newer and a recent desktop Chrome. The [official SmartSpectra Node SDK](https://github.com/Presage-Security/SmartSpectra/tree/main/nodejs) ships native libraries for Linux x64 and ARM64 with glibc 2.35 or newer, Apple Silicon Macs, and Windows x64. Installation downloads several hundred megabytes.

```sh
git clone https://github.com/sharangahirekar1/stillwater.git
cd stillwater
npm ci
npm start
```

Open [Stillwater on this computer](http://127.0.0.1:5173). If the port is busy, set `PORT` in a local `.env` file. The browser and Node server must run on the same machine. The app deliberately listens on loopback only. Do not expose it through a public tunnel or reverse proxy.

### Try the three controls

1. **Play with your breath** uses Presage SmartSpectra. Adults only. You need a webcam, internet access and a [Presage key](https://physiology.presagetech.com/) with chest breathing enabled. Enter your key in the game for one cast, or copy `.env.example` to `.env`, fill in `SMARTSPECTRA_API_KEY` and restart. Never put a key in a recording, source file or public post.
2. **Play with motion** uses the webcam without a key. Slowly raise and lower a hand in front of your chest against a contrasting background. It compares pixels in the browser and has no connection to the SDK.
3. **Play with a button** requires neither a camera nor a key. Hold Space or the onscreen button until the bar fills, then release it and let the float settle. Repeat three times. Enable **Tap instead of hold** in Settings for single-switch play.

Use **Pause** or Escape during play. Pausing preserves completed waves. A new camera session requires fresh consent. Settings also offers a still background and the option to hide the mirrored preview. Sound is off until you enable it.

## How It Responds to Human Signals

[Camera capture](public/camera.mjs) requests video only, center-crops to 640 × 480 RGBA and puts a monotonic microsecond timestamp on each frame. It drops frames when the local socket is falling behind. [The server](server.mjs) checks the host and browser origin and allows one SDK session at a time.

[The Presage adapter](lib/presage.mjs) uses `@smartspectra/node-sdk` 3.5.0. It requests only `MetricType.CHEST_BREATHING`, selects `useCustomInput`, passes frames to `sendFrame`, and reads `decodeMetrics(buf).breathing.upperTrace`. [Presage documents this field](https://presagetech.com/docs/smartspectra-sdk/data-types) as a movement trace whose stability flag comes from a separate rate measurement. Stillwater uses the trace for game input and never interprets it as a clinical or rate reading.

[The wave detector](public/signal.mjs) smooths samples and learns the player's range from the 8th and 92nd percentiles over up to 11 seconds. It rejects flat, noisy and interrupted signals. After a short calibration, a low-to-high-to-low excursion must span at least 1.65 seconds to count. Invalid SDK framing or lighting clears calibration and produces a positioning hint. Completed waves survive interruptions. If the SDK fails, the player can switch controls explicitly. There are no simulated measurements in the game.

[The scene](public/scene.mjs) translates the normalized movement into float height, line curvature, wake and distance from the dock. A short trail of float positions is visible during camera play. Each distinct wave pulls the fish closer, and the final wave reveals a random fish. Species you have yet to find get more weight. Fish size, rarity and species are unrelated to physiology.

## Prize Categories

- **Best Game or Interactive Experience** — each cast is hands-free in SmartSpectra mode. The measured chest movement drives the animation and determines when the player lands the fish.
- **Best Accessibility or Wellbeing Use** — players can fish without repeated clicks, follow their own rhythm, pause without losing completed waves, reduce animation or use a single switch. No scoring target encourages a particular breathing speed or depth.

## Consent and Data Handling

- The title screen and button mode do not access the camera. Before each SmartSpectra cast, the player confirms they are 18 or older and consents to camera processing and automatic AI Insights. Both camera modes require an explicit action before the browser requests video. Keep other people out of view. No microphone is requested.
- Video stays on this computer. Local motion mode compares successive frames inside the tab. SmartSpectra mode sends frames to the Node process on this computer over a loopback WebSocket. The app never saves the camera feed, raw measurements or the in-game key to logs or disk. The detector's history and on-screen trail are held in memory and cleared when capture stops. An optional developer-provided key in the ignored `.env` file remains until you remove it.
- **Record this cast** is a separate opt-in for a new SmartSpectra cast. The [recorder](public/demo.mjs) captures a game-only canvas with the visible normalized breathing trace. No camera images, other apps, microphone, API key or audio are included. Pausing discards an unfinished recording. After the catch, the game holds the clip in memory until you leave the result or close the tab. **Download demo video** saves a WebM file you can review and delete on your device. The game never uploads it. Treat the displayed trace as personal and share a recording only with the player's permission.
- **Stop camera**, pause, leaving the tab, a catch, a disconnection, an error or a three-minute limit ends capture. On socket close the server stops and destroys the SDK instance. Hiding the preview only changes what is shown.
- Stillwater disables [optional SDK telemetry](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy) and accumulated output. Authentication, model delivery, service usage records and automatic AI Insights are separate. The [SmartSpectra SDK Privacy Policy, sections 4, 7, 10 and 11](https://presagetech.com/legal/privacy-policy) describes technical identifiers and usage records, automatic transmission of derived measurements and session information to Presage, and processing of measurements by Anthropic. The game sends no custom AI prompts and uses no generated analysis. Choose local motion or button play to avoid SDK processing.
- Presage states that Insights requests and responses may be kept for the developer account's lifetime and up to 60 days after closure. Usage records and logs may last a year. Different periods apply to backups, security records and de-identified data. Contact support@presagetech.com to request deletion. Clearing the game journal affects local data only.
- In the browser, local storage holds settings, species IDs, counts and best lengths. Use **Fish Journal → Clear journal** to erase catches. Clearing site data removes preferences as well. There is no account, advertising or game analytics.

Stillwater is a game. Movement, light, clothing and camera placement can affect tracking. Breathe comfortably, stop whenever you like, and use another control if tracking feels awkward.

## Verification and live demo

```sh
npm test
npm run test:browser
```

The unit suite loads the native SDK, checks custom-input configuration, and passes real protobuf-encoded fixtures through its decoder. It also covers noisy and flat signals, variable cadence, framing interruptions, optical flow and teardown. The browser suite needs a local Chrome installation. It runs a separate loopback server, uses Chrome's virtual camera and a moving test image, and substitutes test packets for native inference. It never submits credentials or captures a person. Those tests do not establish real-world accuracy.

### Record a live cast

1. Use desktop Chrome, good front lighting and a stable webcam. Select **Start Fishing → Play with your breath** and enter your own key if prompted.
2. Review the consent text, check the adult consent box if you agree, and opt into **Record this cast**. Select **Allow camera & play**. Look for the REC indicator when SmartSpectra connects.
3. Keep your face and upper chest in view. Breathe comfortably. The float and graph should follow the same movement. Moving out of frame should suspend progress and show a positioning hint.
4. After three waves, the camera stops. Select **Download demo video** on the catch screen. Review the recording before sharing it. It shows the actual game state, signal trail and catch in a dedicated layout. The recorder requires a browser with WebM MediaRecorder and canvas capture support.

The [DEV challenge](https://dev.to/challenges/presage-2026-12-09) calls for a public repository, setup instructions, a demo video showing the live Presage signal, and a DEV post using the submission template and the `presagechallenge` tag.

## Credits

The landscape and portrait lake scenes were made with built-in ImageGen. [Art prompts](ART.md) are included. The hand-lettered title is generated by [the lettering script](scripts/lettering.mjs). The icons, float and fish are pixel drawings in the project. The Sound plugin generated the optional lake ambience and splash. The ambience was level-adjusted with short fades and both clips were encoded to MP3. Jersey 10, Pixelify Sans and Nunito are served locally from Fontsource packages, which include their respective font licenses.
