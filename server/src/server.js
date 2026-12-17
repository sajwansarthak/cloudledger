import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { config } from './config/env.js';

async function start() {
  try {
    await connectDB(config.mongoUri);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${config.mongoUri}: ${err.message}`);
    console.error('Is MongoDB running? For local development: docker compose up -d mongo');
    process.exit(1);
  }

  const server = createApp().listen(config.port, () => {
    console.log(`CloudLedger API listening on http://localhost:${config.port} (${config.env})`);
  });

  // Stop accepting new connections, let in-flight requests finish, then close the DB.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
