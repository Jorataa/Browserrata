import http from 'http';
import cors from 'cors';
import express from 'express';
import { WebSocketServer } from 'ws';
import { apiRouter } from './api/routes.js';
import { config } from './config.js';
import { logger } from './logger.js';
import { sessionManager } from './session/SessionManager.js';
import { WebSocketHandler } from './ws/WebSocketHandler.js';

export async function createServer() {
  const app = express();

  // Basic security and parsing middleware
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '30mb' }));

  // Basic request logger
  app.use((req, res, next) => {
    if (req.path !== '/health') {
      logger.debug(`${req.method} ${req.path}`);
    }
    next();
  });

  // Attach API routes
  app.use(apiRouter);

  // Fallback: proxy frontend web requests to Next.js dev server on port 3000
  app.use((req, res) => {
    const options = {
      hostname: '127.0.0.1',
      port: 3000,
      path: req.originalUrl || req.url,
      method: req.method,
      headers: {
        ...req.headers,
        host: '127.0.0.1:3000',
        'x-forwarded-host': req.headers.host || '127.0.0.1:3000',
        'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'http',
      },
    };

    const proxyReq = http.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    });

    proxyReq.on('error', () => {
      res.status(502).send('Frontend Next.js server not reachable on port 3000');
    });

    req.pipe(proxyReq, { end: true });
  });

  // Create HTTP Server
  const server = http.createServer(app);

  // Create WebSocket Server
  const wss = new WebSocketServer({
    server,
    path: '/ws',
  });

  const wsHandler = new WebSocketHandler(wss);

  return { app, server, wss, wsHandler };
}

export async function startServer() {
  try {
    logger.info('Initializing server and browser engine...');
    await sessionManager.initialize();

    const { server, wsHandler } = await createServer();

    server.listen(config.port, config.host, () => {
      logger.info(`Browserrata Server running on http://${config.host}:${config.port}`);
      logger.info(`WebSocket endpoint available at ws://${config.host}:${config.port}/ws`);
    });

    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, initiating graceful shutdown...`);
      wsHandler.shutdown();
      await sessionManager.shutdown();
      server.close(() => {
        logger.info('HTTP server closed');
        process.exit(0);
      });

      // Force exit if hanging
      setTimeout(() => {
        logger.error('Shutdown timed out, force exiting');
        process.exit(1);
      }, 5000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    return { server };
  } catch (err) {
    logger.error('Failed to start server', err);
    process.exit(1);
  }
}
