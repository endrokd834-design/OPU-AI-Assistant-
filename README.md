# OPU Holographic AI Companion

Interactive 2.5D holographic AI assistant powered by **PixiJS 8**, **React + TypeScript**, **Node / Express + Gemini**, **Web Speech API (Bengali & English)**, and **PWA** installability.

---

## Features & Routes

- `/` — Fullscreen pure-black Hologram Mode with wake tap, mic/hands-free barge-in, floating sparkles & love hearts, scanlines, dynamic emitter halo, projection calibration (mirror flip, scale, height offset, alignment grid), offline fallback, and installable PWA controls.
- `/dev/face` — Interactive Face & Expression Lab: 36 face spring parameters, 28 emotion presets, 3-way emotion mixer, 7 micro-expressions, eye actions (`blink`, `wink_L`, `wink_R`, `eyeRoll`, `quick_glance`, `tear_up`), all 12 visemes, and animated Bengali/English viseme timeline preview.
- `/dev/speak` — Voice, Lip-Sync & AI JSON Lab: automatic Bengali (`bn-BD`) / English (`en-US`) detection, emotion prosody scaling, body gesture coupling, voice diagnostics, and direct AI JSON segment playback.
- `/dev/rig` — Skeleton Rig, 2-bone IK, secondary hair/gown physics, and 34 motion gestures.
- `/dev/character` — Full layered SVG Character Sheet validator & preview.

---

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a local `.env` file (never commit real API keys):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   PORT=3000
   ```

3. Start the integrated Express + Vite development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. Production build & run:
   ```bash
   npm run build
   npm start
   ```

5. Run checks & automated tests:
   ```bash
   npm run lint
   npm test
   ```

---

## Deploying & Keeping `GEMINI_API_KEY` Secret

`GEMINI_API_KEY` is read **strictly on the server** inside `server/index.ts` (`/api/chat` and `/api/chat/stream`). The Vite client bundle never embeds any API key or secret.

To deploy:
1. Build the frontend bundle (`npm run build`), which outputs static PWA assets into `dist/`.
2. Run the Node server (`NODE_ENV=production node server.ts` or `npm start`) on any Node 22+ host (Cloud Run, Fly.io, Railway, Render, VPS).
3. Configure environment variables on your host:
   - `GEMINI_API_KEY` (required for live AI conversation)
   - `GEMINI_MODEL` (optional override)
   - `APP_URL` / `ALLOWED_ORIGINS` (optional comma-separated origins allowed for CORS)

---

## Android Phone & Browser Limitations

- **Installable PWA**: In Android Chrome, open the menu (`⋮`) or tap **Install OPU App** in the top HUD to add OPU to the home screen in fullscreen mode. On iOS Safari, tap **Share -> Add to Home Screen**.
- **Bengali Voice (`bn-BD` / `bn-IN`) on Android**:
  If OPU switches to captions for Bengali and warns that Bengali voice is missing:
  1. Open Android **Settings -> System -> Languages & input -> Text-to-speech output** (or search **Text-to-speech**).
  2. Choose **Speech Recognition & Synthesis from Google** as the preferred engine.
  3. Tap the settings gear -> **Install voice data** -> **Bangla (Bangladesh)** (or **Bengali (India)**) and download a female voice pack.
- **Browser Voice & STT Notes**:
  - Speech-to-Text (`SpeechRecognition` / `webkitSpeechRecognition`) works best in Chrome / Edge on Android and desktop. Unsupported browsers still support typing via the message button.
  - Web Speech Synthesis `boundary` events fire cleanly on desktop Chrome/Edge and are often absent on Android WebView/Chrome. OPU automatically falls back to its timed Bengali/English viseme engine + synthetic syllable envelope and adapts speed using utterance completion duration.
  - If an AI key is not set or the device is offline, OPU automatically uses her built-in bilingual offline conversational responses.
