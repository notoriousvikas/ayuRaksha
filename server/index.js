import 'dotenv/config';
import http from 'node:http';

import app from './app.js';
import connectDB from './config/db.js';
import { initSocketServer } from './realtime/socket.js';

const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

async function startServer() {
  try {
    await connectDB();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer, allowedOrigins);

    httpServer.listen(PORT, () => {
      console.log(`Server listening on port ${PORT} (HTTP + Socket.IO)`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
