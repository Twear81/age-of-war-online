import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineRoom, defineServer, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import { config } from "./config";
import { listOpenRooms } from "./lobby";
import { GameRoom } from "./rooms/GameRoom";

export const ROOM_NAME = "game";

/**
 * En-tête Cache-Control d'un fichier du client. Vite nomme les fichiers de `assets/` avec un hash de
 * leur contenu : ils peuvent être gardés un an. Tout le reste (index.html en tête) doit être
 * revalidé à chaque visite, sinon le navigateur garde l'ancien index qui pointe vers l'ancien JS/CSS.
 */
export function cacheControlFor(filePath: string): string {
  const normalized = filePath.replaceAll("\\", "/");
  return /\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.[a-z0-9]+$/.test(normalized)
    ? "public, max-age=31536000, immutable"
    : "no-cache";
}

/** Construit le serveur : salons Colyseus + client statique + healthcheck, sur un seul port. */
export function createServer(options: { clientDist?: string } = {}) {
  const clientDist = options.clientDist ?? config.clientDist;
  return defineServer({
    transport: new WebSocketTransport({ pingInterval: 10_000 }),
    greet: false,
    rooms: {
      [ROOM_NAME]: defineRoom(GameRoom),
    },
    express: (app) => {
      app.get("/healthz", (_req, res) => {
        res.json({ status: "ok" });
      });
      // Parties en attente d'un adversaire (menu du client, rafraîchi toutes les quelques secondes).
      app.get("/api/rooms", async (_req, res) => {
        const rooms = await matchMaker.query({ name: ROOM_NAME });
        res.setHeader("Cache-Control", "no-store");
        res.json({ rooms: listOpenRooms(rooms, Date.now()) });
      });
      const dist = clientDist ? resolve(clientDist) : "";
      if (dist && existsSync(dist)) {
        app.use(
          express.static(dist, {
            index: "index.html",
            setHeaders: (res, filePath) =>
              res.setHeader("Cache-Control", cacheControlFor(filePath)),
          }),
        );
      }
    },
  });
}
