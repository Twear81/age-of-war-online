import { BALANCE, UNITS } from "@aow/shared";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createServer, ROOM_NAME } from "../src/app";
import { isValidRoomCode } from "../src/roomCode";
import type { GameRoom } from "../src/rooms/GameRoom";

/** Attend qu'une condition devienne vraie (l'ordre exact des patchs n'est pas garanti). */
async function until(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("condition non atteinte à temps");
    await new Promise((r) => setTimeout(r, 10));
  }
}

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  colyseus = await boot(createServer({ clientDist: "" }));
});
afterAll(async () => {
  await colyseus.shutdown();
});
beforeEach(async () => {
  await colyseus.cleanup();
});

/** Crée un salon, y fait entrer deux clients et saute le compte à rebours. */
async function startMatch() {
  const host = await colyseus.sdk.create(ROOM_NAME, { name: "Alice" });
  const room = colyseus.getRoomById<GameRoom>(host.roomId);
  const guest = await colyseus.sdk.joinById(host.roomId, { name: "Bob" });
  await room.waitForNextPatch();
  expect(room.state.phase).toBe("countdown");
  room.state.countdown = 0.01; // inutile d'attendre 3 s réelles
  await room.waitForNextTimestep();
  await room.waitForNextTimestep();
  expect(room.state.phase).toBe("playing");
  return { host, guest, room };
}

describe("salon privé par code", () => {
  it("génère un code court et attend le second joueur", async () => {
    const host = await colyseus.sdk.create(ROOM_NAME, { name: "Alice" });
    expect(isValidRoomCode(host.roomId)).toBe(true);
    const room = colyseus.getRoomById<GameRoom>(host.roomId);
    await room.waitForNextPatch();
    expect(room.state.code).toBe(host.roomId);
    expect(room.state.phase).toBe("waiting");
    expect(room.state.players[0]?.name).toBe("Alice");
    expect(room.state.players[0]?.connected).toBe(true);
  });

  it("n'est pas trouvable par matchmaking (salon privé)", async () => {
    await colyseus.sdk.create(ROOM_NAME, {});
    await expect(colyseus.sdk.join(ROOM_NAME, {})).rejects.toThrow();
  });

  it("apparaît dans la liste des parties en attente, puis en disparaît quand elle est pleine", async () => {
    const host = await colyseus.sdk.create(ROOM_NAME, { name: "Alice" });
    const list = async () =>
      ((await colyseus.http.get("/api/rooms")).data as { rooms: { code: string; host: string }[] })
        .rooms;
    expect(await list()).toContainEqual(
      expect.objectContaining({ code: host.roomId, host: "Alice" }),
    );
    await colyseus.sdk.joinById(host.roomId, { name: "Bob" });
    await new Promise((r) => setTimeout(r, 50));
    expect((await list()).map((r) => r.code)).not.toContain(host.roomId);
  });

  it("démarre un compte à rebours de 3 s quand le second joueur rejoint avec le code", async () => {
    const host = await colyseus.sdk.create(ROOM_NAME, {});
    const room = colyseus.getRoomById<GameRoom>(host.roomId);
    const countdown = host.waitForMessage("countdown");
    await colyseus.sdk.joinById(host.roomId, { name: "Bob" });
    expect(await countdown).toEqual({ seconds: BALANCE.countdownSeconds });
    expect(room.state.phase).toBe("countdown");
    expect(room.state.countdown).toBeGreaterThan(BALANCE.countdownSeconds - 0.5);
  });

  it("refuse un troisième joueur", async () => {
    const { host } = await startMatch();
    await expect(colyseus.sdk.joinById(host.roomId, {})).rejects.toThrow();
  });

  it("indique son siège à chaque joueur", async () => {
    const host = await colyseus.sdk.create(ROOM_NAME, {});
    const welcomeGuest = colyseus.sdk
      .joinById(host.roomId, {})
      .then((r) => r.waitForMessage("welcome"));
    expect((await welcomeGuest).player).toBe(1);
  });
});

describe("commandes", () => {
  it("applique une commande valide via la simulation partagée", async () => {
    const { host, room } = await startMatch();
    const goldBefore = room.state.players[0]?.gold ?? 0;
    host.send("spawn", { unitId: "clubman" });
    await room.waitForNextMessage();
    expect(room.state.players[0]?.queue.length).toBe(1);
    expect(room.state.players[0]?.gold).toBeLessThanOrEqual(
      goldBefore - (UNITS.clubman?.cost ?? 0) + 1,
    );
  });

  it("refuse une commande invalide et prévient le client", async () => {
    const { guest } = await startMatch();
    guest.send("spawn", { unitId: "swordsman" });
    expect(await guest.waitForMessage("rejected")).toEqual({
      command: "spawn",
      reason: "wrong_age",
    });
    guest.send("spawn", { unitId: 42 });
    expect(await guest.waitForMessage("rejected")).toEqual({
      command: "spawn",
      reason: "invalid_command",
    });
    guest.send("evolve");
    expect(await guest.waitForMessage("rejected")).toEqual({
      command: "evolve",
      reason: "not_enough_xp",
    });
  });

  it("refuse les commandes avant le début de la partie", async () => {
    const host = await colyseus.sdk.create(ROOM_NAME, {});
    host.send("buyTurret", { turretId: "slingTower" });
    expect(await host.waitForMessage("rejected")).toEqual({
      command: "buyTurret",
      reason: "not_playing",
    });
  });

  it("fait avancer la simulation à 20 ticks/s et synchronise les unités", async () => {
    const { host, room } = await startMatch();
    host.send("spawn", { unitId: "clubman" });
    await host.waitForMessage("events"); // événement "spawn" diffusé
    await room.waitForNextPatch();
    expect(room.state.units.size).toBe(1);
    const unit = [...room.state.units.values()][0];
    expect(unit?.owner).toBe(0);
    const x0 = unit?.x ?? 0;
    await new Promise((r) => setTimeout(r, 300));
    expect(unit?.x).toBeGreaterThan(x0);
  });

  it("synchronise les emplacements de tourelle et la recharge de l'attaque spéciale", async () => {
    const { host, room } = await startMatch();
    // biome-ignore lint/complexity/useLiteralKeys: accès volontaire au champ privé `sim` en test
    room["sim"].players[0].gold = 10_000;
    // biome-ignore lint/complexity/useLiteralKeys: idem, jauge de l'attaque spéciale remplie
    room["sim"].players[0].specialCooldown = 0;
    host.send("buySlot");
    host.send("buyTurret", { turretId: "rockCatapult", slot: 1 });
    host.send("special");
    await host.waitForMessage("events"); // événements "turret" et "special"
    await room.waitForNextPatch();
    const me = room.state.players[0];
    expect(me?.turrets.map((t) => t.turretId)).toEqual(["", "rockCatapult"]);
    expect(me?.specialCooldown).toBeGreaterThan(50);

    host.send("sellTurret", { slot: 1 });
    await room.waitForNextPatch();
    expect(me?.turrets.map((t) => t.turretId)).toEqual(["", ""]);
    host.send("special");
    expect(await host.waitForMessage("rejected")).toEqual({
      command: "special",
      reason: "special_cooldown",
    });
  });
});

describe("déconnexion", () => {
  it("met la partie en pause puis accepte la reconnexion dans le délai", async () => {
    const { host, room } = await startMatch();
    host.reconnection.enabled = false;
    const token = host.reconnectionToken;
    await host.leave(false); // coupure non volontaire
    await until(() => room.state.players[0]?.connected === false);
    expect(room.state.reconnectTimeout).toBeGreaterThan(0);
    const timeBefore = room.state.time;
    await new Promise((r) => setTimeout(r, 200));
    expect(room.state.time).toBe(timeBefore); // en pause

    const back = await colyseus.sdk.reconnect(token);
    expect(back.roomId).toBe(room.roomId);
    await until(() => room.state.players[0]?.connected === true);
    expect(room.state.phase).toBe("playing");
    await new Promise((r) => setTimeout(r, 200));
    expect(room.state.time).toBeGreaterThan(timeBefore);
  });

  it("donne la victoire à l'adversaire si la reconnexion expire", async () => {
    const { host, guest, room } = await startMatch();
    room.reconnectSeconds = 0.3;
    host.reconnection.enabled = false;
    await host.leave(false);
    await new Promise((r) => setTimeout(r, 900));
    expect(room.state.phase).toBe("ended");
    expect(room.state.winner).toBe(1);
    expect(room.state.endReason).toBe("forfeit");
    guest.send("rematch");
    await new Promise((r) => setTimeout(r, 100));
    expect(room.state.phase).toBe("ended"); // pas de revanche sans adversaire
  });

  it("un départ volontaire en cours de partie est un forfait", async () => {
    const { guest, room } = await startMatch();
    await guest.leave(true);
    await new Promise((r) => setTimeout(r, 100));
    expect(room.state.phase).toBe("ended");
    expect(room.state.winner).toBe(0);
  });
});

describe("fin de partie et revanche", () => {
  it("termine la partie quand une base tombe, puis relance si les deux demandent la revanche", async () => {
    const { host, guest, room } = await startMatch();
    // Raccourci de test : on vide directement la base du joueur 1 dans la simulation.
    // biome-ignore lint/complexity/useLiteralKeys: accès volontaire au champ privé `sim` en test
    room["sim"].players[1].baseHp = 0;
    await room.waitForNextTimestep();
    await room.waitForNextPatch();
    expect(room.state.phase).toBe("ended");
    expect(room.state.winner).toBe(0);
    expect(room.state.endReason).toBe("base_destroyed");

    host.send("spawn", { unitId: "clubman" });
    expect(await host.waitForMessage("rejected")).toEqual({
      command: "spawn",
      reason: "not_playing",
    });

    host.send("rematch");
    await room.waitForNextMessage();
    expect(room.state.players[0]?.rematch).toBe(true);
    expect(room.state.phase).toBe("ended");

    guest.send("rematch");
    await room.waitForNextMessage();
    expect(room.state.phase).toBe("countdown");
    expect(room.state.winner).toBe(-1);
    expect(room.state.players[1]?.baseHp).toBe(1000);
    expect(room.state.players[0]?.gold).toBe(BALANCE.startingGold);
    expect(room.state.units.size).toBe(0);
  });
});
