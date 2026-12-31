import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  const token = socket.handshake.auth?.token;
  if (token) {
    try {
      const decoded = jwt.verify(String(token), env.jwtSecret) as { userId: string };
      socket.join(`user:${decoded.userId}`);
    } catch {
      // unauthenticated socket stays in public namespace
    }
  }
});

server.listen(env.port, () => {
  console.log(`AgriDirect API & Socket.IO server running on http://localhost:${env.port}`);
});
