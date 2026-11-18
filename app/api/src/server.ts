import { app } from './app';
import { env } from './config/env';

async function bootstrap() {
  try {
    await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    console.log(`🚀 HTTP Server running on http://localhost:${env.PORT}`);
    console.log(`📚 Swagger Docs available at http://localhost:${env.PORT}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

bootstrap();
