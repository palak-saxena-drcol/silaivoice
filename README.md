# SilaiVoice — Hands-Free Voice Measurement & Order Assistant

**SilaiVoice** is an offline-ready, sunlight-readable, mobile-first web assistant designed for neighborhood tailors, boutiques, and home-based women tailors in India. It lets tailors record measurements hands-free while holding the measuring tape—with **zero secret API keys** and **100% browser-local persistence**.

---

## Quick Start with Docker

Ensure Docker and Docker Compose are installed, then run from the project root:

```bash
docker compose up --build
```

Open **`http://localhost:3000`** in your browser. The production build starts immediately on port `3000` with pre-loaded sample orders (`Customer A - Cotton Kurta` and `Customer B - Festive Suit`) and zero `.env` setup required.

---

## Local Development (Without Docker)

```bash
npm install
npm run dev
```

To run the pure voice-parser unit tests:

```bash
npx --yes tsx --test src/utils/voiceParser.test.ts
```

---

## How the Voice Flow Works

1. **Home Dashboard (`Offline Ready (Local Cache)`)**
   - Shows the local-cache status indicator and a **Quick Search** bar to pull up repeat customers in 1 second.
   - Pre-loads **Customer A (Cotton Kurta)** and **Customer B (Festive Suit)** so the order book is immediately usable.
   - Tap **Start New Order** to capture measurements, or **Try Sample Voice Demo** for a 1-click guided walkthrough.

2. **Hands-Free Voice Capture (`SpeechRecognition` / `webkitSpeechRecognition`)**
   - Speak naturally:
     > *"Customer X, cotton kurta, length 42, shoulder 15, sleeve 22, collar neck, delivery Tuesday"*
   - **Spoken Fractions**: Phrases like *"sleeve twenty-two and a half"* or *"shoulder fifteen and a quarter"* automatically parse to `22.5` and `15.25`.
   - **Mid-Order Edits & Undo**: Say *"Change sleeve to 23"* to update the Sleeve card (it flashes green for 1 second), or say *"Undo last"* to revert the last change.
   - **Sanity Guardrail**: Unrealistic numbers (e.g., `length 420`) highlight the card in amber and ask *"Did you say length 42?"* with quick **Confirm** and **Fix** buttons.

3. **Calm Voice Readback & Audio Chime (`speechSynthesis` + Web Audio API)**
   - SilaiVoice stays quiet while you are speaking. After a **2-second pause** (or when tapping **Confirm & Speak Back**), it reads back calmly:
     > *"Logged cotton kurta for Customer X, length 42, shoulder 15, sleeve 23, collar neck, delivery Tuesday."*
   - Saving an order plays a soft Web Audio API chime and stores the order in `localStorage`.

4. **Fabric Photo & Dual-View Slips**
   - Tap **Take Fabric Photo** (or say *"Take fabric photo"*) to snap/upload a cloth photo or attach a sample swatch.
   - Switch seamlessly between:
     - **Customer Receipt View**: Includes pricing, balance, delivery day, fabric swatch, and a 1-click **Share WhatsApp Summary** button.
     - **Karigar Worker Slip**: Clean cutting & stitching chart with Hindi/tailor terms (`Lambai`, `Teera`, `Asteen`, `Seena`, `Kamar`, `Seat`) and **zero pricing clutter**.

5. **1-Click Judge Demo Mode (No Microphone Needed)**
   - On the Capture screen (or directly from the Home Dashboard), click **Try Sample Voice Demo** to watch an animated step-by-step voice entry, a live *"Change sleeve to 23"* edit with green flash, and spoken summary playback.
