const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// In-memory stream store
const streams = {};

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── PWA Icons ───────────────────────────────────────────────────────────────
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="80" fill="#000005"/>
  <text x="256" y="330" font-size="290" text-anchor="middle" font-family="Georgia,serif" font-weight="900" fill="#00ff88">E</text>
  <circle cx="385" cy="160" r="22" fill="#00ff88"/>
</svg>`;
app.get('/icon-192.png', (req, res) => { res.setHeader('Content-Type', 'image/svg+xml'); res.send(ICON_SVG); });
app.get('/icon-512.png', (req, res) => { res.setHeader('Content-Type', 'image/svg+xml'); res.send(ICON_SVG); });

// ─── REST API ────────────────────────────────────────────────────────────────

// List all live streams
app.get('/api/streams', (req, res) => {
  const list = Object.values(streams).map((s) => ({
    id: s.id,
    title: s.title,
    streamer: s.streamer,
    category: s.category,
    thumbnail: s.thumbnail,
    viewerCount: s.viewers.size,
    startedAt: s.startedAt,
    live: s.live,
  }));
  res.json(list);
});

// Get a single stream
app.get('/api/streams/:id', (req, res) => {
  const stream = streams[req.params.id];
  if (!stream) return res.status(404).json({ error: 'Stream not found' });
  res.json({
    id: stream.id,
    title: stream.title,
    streamer: stream.streamer,
    category: stream.category,
    thumbnail: stream.thumbnail,
    viewerCount: stream.viewers.size,
    startedAt: stream.startedAt,
    live: stream.live,
  });
});

// Create / start a stream
app.post('/api/streams', (req, res) => {
  const { title, streamer, category } = req.body;
  if (!title || !streamer) {
    return res.status(400).json({ error: 'title and streamer are required' });
  }
  const id = uuidv4();
  streams[id] = {
    id,
    title: title.trim(),
    streamer: streamer.trim(),
    category: (category || 'General').trim(),
    thumbnail: `https://picsum.photos/seed/${id}/320/180`,
    viewers: new Set(),
    chatHistory: [],
    live: true,
    startedAt: new Date().toISOString(),
  };
  io.emit('stream:created', {
    id,
    title: streams[id].title,
    streamer: streams[id].streamer,
    category: streams[id].category,
    thumbnail: streams[id].thumbnail,
    viewerCount: 0,
    startedAt: streams[id].startedAt,
    live: true,
  });
  res.status(201).json({ id });
});

// End a stream
app.delete('/api/streams/:id', (req, res) => {
  const stream = streams[req.params.id];
  if (!stream) return res.status(404).json({ error: 'Stream not found' });
  stream.live = false;
  io.to(req.params.id).emit('stream:ended', { id: req.params.id });
  io.emit('stream:ended', { id: req.params.id });
  delete streams[req.params.id];
  res.json({ success: true });
});

// ─── Socket.IO ───────────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  // Viewer joins a stream room
  socket.on('viewer:join', ({ streamId, username }) => {
    const stream = streams[streamId];
    if (!stream) return socket.emit('error', { message: 'Stream not found' });

    socket.join(streamId);
    socket.data.streamId = streamId;
    socket.data.username = username || 'Anonymous';
    stream.viewers.add(socket.id);

    // Send recent chat history to new viewer
    socket.emit('chat:history', stream.chatHistory.slice(-50));

    // Broadcast updated viewer count
    const count = stream.viewers.size;
    io.to(streamId).emit('viewer:count', { streamId, count });
    io.emit('viewer:count', { streamId, count });
  });

  // Viewer leaves a stream room
  socket.on('viewer:leave', ({ streamId }) => {
    leaveStream(socket, streamId);
  });

  // Chat message
  socket.on('chat:message', ({ streamId, username, message }) => {
    const stream = streams[streamId];
    if (!stream) return;
    if (!message || !message.trim()) return;

    const msg = {
      id: uuidv4(),
      username: (username || 'Anonymous').trim(),
      message: message.trim().slice(0, 300),
      timestamp: new Date().toISOString(),
    };
    stream.chatHistory.push(msg);
    // Keep history bounded
    if (stream.chatHistory.length > 200) stream.chatHistory.shift();

    io.to(streamId).emit('chat:message', msg);
  });

  // Streamer sends a status update
  socket.on('stream:update', ({ streamId, title, category }) => {
    const stream = streams[streamId];
    if (!stream) return;
    if (title) stream.title = title.trim();
    if (category) stream.category = category.trim();
    io.to(streamId).emit('stream:update', { streamId, title: stream.title, category: stream.category });
    io.emit('stream:update', { streamId, title: stream.title, category: stream.category });
  });

  // Cleanup on disconnect
  socket.on('disconnect', () => {
    if (socket.data.streamId) {
      leaveStream(socket, socket.data.streamId);
    }
  });
});

function leaveStream(socket, streamId) {
  const stream = streams[streamId];
  socket.leave(streamId);
  if (stream) {
    stream.viewers.delete(socket.id);
    const count = stream.viewers.size;
    io.to(streamId).emit('viewer:count', { streamId, count });
    io.emit('viewer:count', { streamId, count });
  }
}

server.listen(PORT, () => {
  console.log(`ELLLISTRIPY live stream server running on http://localhost:${PORT}`);
});
