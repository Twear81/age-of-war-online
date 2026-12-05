import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineRoom, defineServer } from "colyseus";
import express from "express";
import { config } from "./config";
import { GameRoom } from "./rooms/GameRoom";

export const ROOM_NAME = "game";

/** Construit le serveur : salons Colyseus + client statique + healthcheck, sur un seul port. */
export function createServer(options: { clientDist?: string } = {}) {
  const clientDist = options.clientDist ?? config.clientDist;
  return defineServer({
    rooms: {
      [ROOM_NAME]: defineRoom(GameRoom),
    },
    express: (app) => {
      app.get("/healthz", (_req, res) => {
        res.json({ status: "ok" });
      });
      const dist = clientDist ? resolve(clientDist) : "";
      if (dist && existsSync(dist)) {
        app.use(express.static(dist, { index: "index.html", maxAge: "1h" }));
      }
    },
  });
}
