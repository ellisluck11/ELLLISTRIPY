const express = require('express');
const http = require('http');
const https = require('https');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const selfsigned = require('selfsigned');

const app = express();
const PORT = process.env.PORT || 3000;
const HTTPS_PORT = process.env.HTTPS_PORT || 3443;

// ─── In-memory state ──────────────────────────────────────────────────────────
const streams = {};
const broadcasterSockets = {}; // streamId -> socket.id
let io; // set in startServers()

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── PWA Icons ────────────────────────────────────────────────────────────────
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="80" fill="#000005"/>
  <text x="256" y="330" font-size="290" text-anchor="middle" font-family="Georgia,serif" font-weight="900" fill="#00ff88">E</text>
  <circle cx="385" cy="160" r="22" fill="#00ff88"/>
</svg>`;
app.get('/icon-192.png', (req, res) => { res.setHeader('Content-Type', 'image/svg+xml'); res.send(ICON_SVG); });
app.get('/icon-512.png', (req, res) => { res.setHeader('Content-Type', 'image/svg+xml'); res.send(ICON_SVG); });

// ─── REST API ─────────────────────────────────────────────────────────────────

app.get('/api/streams', (req, res) => {
  const list = Object.values(streams).map((s) => ({
    id: s.id, title: s.title, streamer: s.streamer,
    category: s.category, thumbnail: s.thumbnail,
    viewerCount: s.viewers.size, startedAt: s.startedAt, live: s.live,
  }));
  res.json(list);
});

app.get('/api/streams/:id', (req, res) => {
  const stream = streams[req.params.id];
  if (!stream) return res.status(404).json({ error: 'Stream not found' });
  res.json({
    id: stream.id, title: stream.title, streamer: stream.streamer,
    category: stream.category, thumbnail: stream.thumbnail,
    viewerCount: stream.viewers.size, startedAt: stream.startedAt, live: stream.live,
  });
});

app.post('/api/streams', (req, res) => {
  const { title, streamer, category } = req.body;
  if (!title || !streamer) return res.status(400).json({ error: 'title and streamer are required' });
  const id = uuidv4();
  streams[id] = {
    id, title: title.trim(), streamer: streamer.trim(),
    category: (category || 'General').trim(),
    thumbnail: `https://picsum.photos/seed/${id}/320/180`,
    viewers: new Set(), chatHistory: [], live: true,
    startedAt: new Date().toISOString(),
  };
  if (io) io.emit('stream:created', { id, title: streams[id].title, streamer: streams[id].streamer,
    category: streams[id].category, thumbnail: streams[id].thumbnail, viewerCount: 0,
    startedAt: streams[id].startedAt, live: true });
  res.status(201).json({ id });
});

app.delete('/api/streams/:id', (req, res) => {
  const stream = streams[req.params.id];
  if (!stream) return res.status(404).json({ error: 'Stream not found' });
  stream.live = false;
  if (io) {
    io.to(req.params.id).emit('stream:ended', { id: req.params.id });
    io.emit('stream:ended', { id: req.params.id });
  }
  delete streams[req.params.id];
  res.json({ success: true });
});

// ─── Socket.IO event handlers ─────────────────────────────────────────────────

function setupSocketHandlers(ioInstance) {
  ioInstance.on('connection', (socket) => {

    socket.on('viewer:join', ({ streamId, username }) => {
      const stream = streams[streamId];
      if (!stream) return socket.emit('error', { message: 'Stream not found' });
      socket.join(streamId);
      socket.data.streamId = streamId;
      socket.data.username = username || 'Anonymous';
      stream.viewers.add(socket.id);
      socket.emit('chat:history', stream.chatHistory.slice(-50));
      const count = stream.viewers.size;
      ioInstance.to(streamId).emit('viewer:count', { streamId, count });
      ioInstance.emit('viewer:count', { streamId, count });
    });

    socket.on('viewer:leave', ({ streamId }) => { leaveStream(socket, streamId, ioInstance); });

    socket.on('chat:message', ({ streamId, username, message }) => {
      const stream = streams[streamId];
      if (!stream || !message || !message.trim()) return;
      const msg = { id: uuidv4(), username: (username || 'Anonymous').trim(),
                    message: message.trim().slice(0, 300), timestamp: new Date().toISOString() };
      stream.chatHistory.push(msg);
      if (stream.chatHistory.length > 200) stream.chatHistory.shift();
      ioInstance.to(streamId).emit('chat:message', msg);
    });

    socket.on('stream:update', ({ streamId, title, category }) => {
      const stream = streams[streamId];
      if (!stream) return;
      if (title) stream.title = title.trim();
      if (category) stream.category = category.trim();
      ioInstance.to(streamId).emit('stream:update', { streamId, title: stream.title, category: stream.category });
      ioInstance.emit('stream:update', { streamId, title: stream.title, category: stream.category });
    });

    // ── WebRTC signaling ──────────────────────────────────────────────────────

    socket.on('webrtc:register-broadcaster', ({ streamId }) => {
      broadcasterSockets[streamId] = socket.id;
    });

    socket.on('webrtc:viewer-ready', ({ streamId }) => {
      const bcastId = broadcasterSockets[streamId];
      if (bcastId) ioInstance.to(bcastId).emit('webrtc:viewer-connected', { viewerSocketId: socket.id });
    });

    socket.on('webrtc:offer', ({ toSocketId, offer }) => {
      ioInstance.to(toSocketId).emit('webrtc:offer', { offer, fromSocketId: socket.id });
    });

    socket.on('webrtc:answer', ({ toSocketId, answer }) => {
      ioInstance.to(toSocketId).emit('webrtc:answer', { answer, fromSocketId: socket.id });
    });

    socket.on('webrtc:ice-candidate', ({ toSocketId, candidate }) => {
      ioInstance.to(toSocketId).emit('webrtc:ice-candidate', { candidate, fromSocketId: socket.id });
    });

    socket.on('disconnect', () => {
      if (socket.data.streamId) leaveStream(socket, socket.data.streamId, ioInstance);
      for (const [sid, bcastId] of Object.entries(broadcasterSockets)) {
        if (bcastId === socket.id) delete broadcasterSockets[sid];
      }
    });
  });
}

function leaveStream(socket, streamId, ioInstance) {
  const stream = streams[streamId];
  socket.leave(streamId);
  if (stream) {
    stream.viewers.delete(socket.id);
    const count = stream.viewers.size;
    ioInstance.to(streamId).emit('viewer:count', { streamId, count });
    ioInstance.emit('viewer:count', { streamId, count });
  }
}

// ─── Start servers ────────────────────────────────────────────────────────────
async function startServers() {
  const httpServer = http.createServer(app);

  let httpsServer;
  try {
    const pems = await selfsigned.generate([{ name: 'commonName', value: 'localhost' }], { days: 365 });
    httpsServer = https.createServer({ key: pems.private, cert: pems.cert }, app);
  } catch (e) {
    console.warn('Could not generate HTTPS cert:', e.message);
  }

  io = new Server();
  io.attach(httpServer);
  if (httpsServer) io.attach(httpsServer);

  // Also set module-level io so REST handlers can use it
  setupSocketHandlers(io);

  httpServer.listen(PORT, () => {
    console.log(`ELLLISTRIPY server running on http://localhost:${PORT}`);
    if (httpsServer) {
      console.log(`📷  Camera on mobile needs HTTPS: https://<your-local-ip>:${HTTPS_PORT}`);
      console.log(`    (Accept the "not secure" browser warning — it's safe on your local network)`);
    }
  });

  if (httpsServer) {
    httpsServer.listen(HTTPS_PORT, () => {
      console.log(`🔒  HTTPS server on https://localhost:${HTTPS_PORT}`);
    });
  }
}

startServers().catch(console.error);
