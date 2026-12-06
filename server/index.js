import 'dotenv/config';
import http from 'node:http';
import mongoose from 'mongoose';

import app, { allowedOrigins } from './app.js';
import connectDB from './config/db.js';
import { initSocketServer } from './realtime/socket.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be set in production.');
    }

    await connectDB();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer, allowedOrigins);

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`Server listening on port ${PORT} (HTTP + Socket.IO)`);
    });

    const shutdown = async (signal) => {
      console.log(`${signal} received. Shutting down gracefully...`);
      const forceExitTimer = setTimeout(() => {
        console.error('Forced shutdown after timeout.');
        process.exit(1);
      }, 10000);
      forceExitTimer.unref();

      httpServer.close(async () => {
        try {
          await mongoose.connection.close();
          console.log('HTTP server and MongoDB connection closed.');
          process.exit(0);
        } catch (err) {
          console.error('Error closing MongoDB connection:', err.message);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
