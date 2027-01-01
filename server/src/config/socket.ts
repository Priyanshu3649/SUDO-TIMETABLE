import type { Server as HttpServer } from "node:http";

import { Server as SocketServer } from "socket.io";

import { verifyAccessToken } from "../modules/auth/token.service.js";
import { createCorsOrigin } from "./client-origins.js";

let socketServer: SocketServer | null = null;

export const attachSocketServer = (
  httpServer: HttpServer,
  clientOrigins: string[],
): SocketServer => {
  socketServer = new SocketServer(httpServer, {
    cors: {
      origin: createCorsOrigin(clientOrigins),
      credentials: true,
    },
  });

  socketServer.use((socket, next) => {
    const rawToken =
      typeof socket.handshake.auth?.token === "string"
        ? socket.handshake.auth.token
        : socket.handshake.headers.authorization?.startsWith("Bearer ")
          ? socket.handshake.headers.authorization.slice("Bearer ".length)
          : null;

    if (!rawToken) {
      next(new Error("AUTH_REQUIRED"));
      return;
    }

    try {
      const subject = verifyAccessToken(rawToken);
      socket.data.userId = subject.id;
      socket.data.role = subject.role;
      next();
    } catch {
      next(new Error("AUTH_INVALID"));
    }
  });

  socketServer.on("connection", (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) {
      void socket.join(`user:${userId}`);
    }

    const schoolId = socket.handshake.auth?.schoolId;
    if (typeof schoolId === "string" && schoolId.length > 0) {
      void socket.join(`school:${schoolId}`);
    }

    socket.emit("system.connected", {
      socketId: socket.id,
      timestamp: new Date().toISOString(),
    });
  });

  return socketServer;
};

export const getSocketServer = (): SocketServer => {
  if (!socketServer) {
    throw new Error("Socket.IO has not been initialized.");
  }

  return socketServer;
};
