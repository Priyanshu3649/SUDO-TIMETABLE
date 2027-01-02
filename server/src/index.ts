import { createServer } from "node:http";

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { disconnectPrisma } from "./config/prisma.js";
import { redisCache } from "./config/redis.js";
import { attachSocketServer } from "./config/socket.js";
import { startNotificationWorker, stopNotificationWorker } from "./modules/notifications/outbox.worker.js";

const app = createApp();
const httpServer = createServer(app);

attachSocketServer(httpServer, env.CLIENT_ORIGINS);

httpServer.listen(env.PORT, () => {
  console.info(`API listening on http://localhost:${env.PORT}`);

  if (process.env.NOTIFICATION_WORKER_ENABLED !== "false") {
    startNotificationWorker();
  }
});

const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
  console.info(`${signal} received. Draining in-flight requests before shutdown.`);

  stopNotificationWorker();

  // Finish running HTTP work before closing the database pool.
  await new Promise<void>((resolve, reject) => {
    httpServer.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  await disconnectPrisma();
  await redisCache.disconnect();

  process.exit(0);
};

process.on("SIGINT", (signal) => {
  void shutdown(signal);
});

process.on("SIGTERM", (signal) => {
  void shutdown(signal);
});
