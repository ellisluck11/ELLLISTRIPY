# ELLisTripOnMe — Live Ecosystem

A **cyberpunk live streaming ecosystem** — mobile-first app with 7 branches, real-time chat, AI music generation, shopping, community, wallet and more. Built with Node.js, Express, and Socket.IO.

> *"A vast, glowing cyber-maze floats in void-black space… deep emerald and electric cobalt… ELLisTripOnMe in electric cursive."*

---

## Quick Start

```bash
npm install
npm start
```

Open the **ELLISTRIPONME mobile app** at → **[http://localhost:3000/app.html](http://localhost:3000/app.html)**

---

## 🌐 Universe — 7 Branches

| Branch | URL | Description |
|---|---|---|
| 🌐 **ELLISTRIPONWE**   | `/community.html`  | Community feed, rooms, posts |
| 🕰️ **ELLISTRIPONUS**   | `/past-lives.html` | Timeline, archived streams, memory capsules |
| 🛒 **ELLISTRIPONSHOP** | `/shop.html`       | Drops, products, EC coin prices |
| 📢 **ELLISTRIPONADS**  | `/ads.html`        | Ad campaigns, performance metrics |
| 💳 **ELLISTRIPONPAY**  | `/pay.html`        | Profile, EC wallet, transactions |
| 🎵 **ELLISTRIPONAI**   | `/ai.html`         | AI music generator, waveform visualizer |
| 💻 **ELLISTRIPONTECH** | `/tech.html`       | Silicon Valley news, startups, jobs |

---

## 📡 Live Streaming (base layer)

| Page | URL | Purpose |
|---|---|---|
| Stream Home | `/` or `/index.html` | Browse live streams, go live |
| Watch | `/stream.html?id=<id>` | Watch a stream + live chat |
| Broadcast | `/broadcast.html?id=<id>` | Streamer control panel |

---

## 🎨 Visual Theme

- **Palette**: Void-black `#000005` · Deep Emerald `#00ff88` · Electric Cobalt `#0055ff` · Magenta `#ff00cc` · Amber `#ffaa00`
- **Typography**: Orbitron (headers) · Dancing Script (logo) · Rajdhani (body)
- **Effects**: Neon glows, animated waveforms, perspective maze floor, billboard tile grid, CSS star field

---

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/streams` | List all live streams |
| `GET` | `/api/streams/:id` | Get stream details |
| `POST` | `/api/streams` | Start a stream |
| `DELETE` | `/api/streams/:id` | End a stream |

---

## Stack

- **Backend**: Node.js · Express · Socket.IO
- **Frontend**: Vanilla HTML/CSS/JS · mobile-first · no framework dependencies
- **Real-time**: WebSockets via Socket.IO
- **Currency**: EC (ELLiStrip Coins)
