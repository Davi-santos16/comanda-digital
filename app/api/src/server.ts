import { app } from './app';
import { env } from './config/env';
import {
  closeRealtimeServer,
  initRealtimeServer,
} from './shared/realtime/socket.server';

async function bootstrap() {
  try {
    await app.ready();
    initRealtimeServer(app.server);

    await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    console.log(`🚀 HTTP Server running on http://localhost:${env.PORT}`);
    console.log(`⚡ Socket.IO ready on ws://localhost:${env.PORT}`);
    if (env.NODE_ENV !== 'production') {
      console.log(`📚 Swagger Docs available at http://localhost:${env.PORT}/docs`);
    }
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  try {
    await closeRealtimeServer();
    await app.close();
    process.exit(0);
  } catch (err) {
    console.error(`Error shutting down server on ${signal}:`, err);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

bootstrap();

