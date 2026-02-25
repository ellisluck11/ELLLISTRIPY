# ELLLISTRIPY — Live Ecosystem

A **live streaming base app** built with Node.js, Express, and Socket.IO.  
Stream, chat, and watch — all in real time.

---

## Features

- 🔴 **Go Live** — create a named stream with title & category
- 🎬 **Watch Streams** — viewer page with live chat and real-time viewer count
- 📡 **Broadcast Dashboard** — streamer control panel with live stats, chat, and stream-info updates
- 💬 **Real-time Chat** — powered by Socket.IO, with message history for late joiners
- 🔔 **Live Notifications** — toast alerts when streams start/end
- 📱 **Responsive** — works on desktop and mobile

---

## Quick Start

```bash
npm install
npm start
```

Then open [http://localhost:3000](http://localhost:3000).

---

## How It Works

| Page | URL | Purpose |
|---|---|---|
| Home | `/` | Browse live streams, go live |
| Watch | `/stream.html?id=<id>` | Watch a stream + live chat |
| Broadcast | `/broadcast.html?id=<id>` | Streamer control panel |

### API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/streams` | List all live streams |
| `GET` | `/api/streams/:id` | Get stream details |
| `POST` | `/api/streams` | Create / start a stream |
| `DELETE` | `/api/streams/:id` | End a stream |

### Socket.IO Events

| Event | Direction | Description |
|---|---|---|
| `viewer:join` | client → server | Join a stream room |
| `viewer:leave` | client → server | Leave a stream room |
| `viewer:count` | server → client | Updated viewer count |
| `chat:message` | both | Send / receive chat message |
| `chat:history` | server → client | Recent chat history on join |
| `stream:created` | server → client | New stream started |
| `stream:ended` | server → client | Stream ended |
| `stream:update` | both | Title / category updated |

---

## Stack

- **Backend**: Node.js · Express · Socket.IO
- **Frontend**: Vanilla HTML/CSS/JS (no framework dependencies)
- **Real-time**: WebSockets via Socket.IO
