/**
 * Test de bout en bout : lance le serveur, connecte deux clients avec le SDK Colyseus,
 * et les fait jouer une partie complète jusqu'à la victoire (puis vérifie la revanche).
 *
 *   npm run e2e                 # serveur lancé depuis les sources (tsx)
 *   npm run e2e -- --dist       # serveur de production (server/dist, nécessite `npm run build`)
 *
 * Joueur 0 (« Attaquant ») : produit en continu un mélange d'unités, évolue dès que possible.
 * Joueur 1 (« Défenseur ») : produit une unité de mêlée de temps en temps.
 * En cours de partie, le défenseur subit une coupure réseau puis se reconnecte (pause vérifiée).
 * Le serveur tourne avec SIM_SPEED=10 (10 pas de simulation par tick) pour que la partie reste courte.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { AGES, type GameEvent, getUnitDef } from "@aow/shared";
import { Client, type Room } from "@colyseus/sdk";

const PORT = Number(process.env.E2E_PORT ?? 2570);
const URL = `http://127.0.0.1:${PORT}`;
const MATCH_TIMEOUT_MS = 3 * 60_000;
/** Accélération de la simulation côté serveur (SIM_SPEED) pour garder l'e2e court. */
const SIM_SPEED = Number(process.env.E2E_SIM_SPEED ?? 10);
const useDist = process.argv.includes("--dist");
const root = resolve(import.meta.dirname, "..");

interface PlayerView {
  occupied: boolean;
  connected: boolean;
  rematch: boolean;
  gold: number;
  xp: number;
  age: number;
  baseHp: number;
  queue: { length: number };
  turrets: { turretId: string }[];
  specialCooldown: number;
}
interface StateView {
  code: string;
  phase: string;
  countdown: number;
  reconnectTimeout: number;
  winner: number;
  endReason: string;
  time: number;
  players: PlayerView[];
  units: { size: number };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (msg: string) => console.log(`[e2e] ${msg}`);

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Échec : ${message}`);
  log(`✓ ${message}`);
}

async function waitFor(what: string, predicate: () => boolean, timeoutMs = 10_000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error(`Délai dépassé en attendant : ${what}`);
    await sleep(25);
  }
}

function startServer(): ChildProcess {
  const env = {
    ...process.env,
    PORT: String(PORT),
    CLIENT_DIST: "",
    RECONNECT_SECONDS: "30",
    SIM_SPEED: String(SIM_SPEED),
  };
  const entry = useDist ? "server/dist/index.js" : "server/src/index.ts";
  if (useDist && !existsSync(resolve(root, entry))) {
    throw new Error(
      "server/dist introuvable : lancez `npm run build` avant `npm run e2e -- --dist`.",
    );
  }
  const args = useDist ? [entry] : ["--import", "tsx", entry];
  log(
    `démarrage du serveur (${useDist ? "dist" : "sources"}, SIM_SPEED=${SIM_SPEED}) sur le port ${PORT}`,
  );
  const child = spawn(process.execPath, args, {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (d: Buffer) => process.stdout.write(`[server] ${d}`));
  child.stderr?.on("data", (d: Buffer) => process.stderr.write(`[server] ${d}`));
  return child;
}

async function waitForServer(): Promise<void> {
  const start = Date.now();
  for (;;) {
    try {
      const res = await fetch(`${URL}/healthz`);
      if (res.ok) return;
    } catch {
      // pas encore prêt
    }
    if (Date.now() - start > 20_000) throw new Error("Le serveur ne répond pas sur /healthz");
    await sleep(200);
  }
}

/** Abonne des gestionnaires neutres aux messages que le bot n'exploite pas (évite les avertissements du SDK). */
function quiet(room: Room, types: string[]): Room {
  for (const type of types) room.onMessage(type, () => {});
  return room;
}

/** Compteurs d'événements reçus par un client. */
function trackEvents(room: Room, counters: Record<string, number>): void {
  room.onMessage("events", (events: GameEvent[]) => {
    for (const e of events) counters[e.type] = (counters[e.type] ?? 0) + 1;
  });
}

async function main(): Promise<void> {
  const server = startServer();
  let exitCode = 0;
  try {
    await waitForServer();
    assert(true, "serveur prêt (/healthz)");

    // ── Salon privé par code ────────────────────────────────────
    const clientA = new Client(URL);
    const clientB = new Client(URL);
    const host = quiet(await clientA.create("game", { name: "Attaquant" }), [
      "welcome",
      "countdown",
    ]);
    const code = host.roomId;
    assert(/^[A-Z2-9]{5}$/.test(code), `salon créé avec le code ${code}`);
    const guestMessages = ["welcome", "countdown", "events", "rejected"];
    let guest = quiet(await clientB.joinById(code, { name: "Défenseur" }), guestMessages);
    const rejectedA: string[] = [];
    host.onMessage("rejected", (m: { reason: string }) => rejectedA.push(m.reason));
    const eventsA: Record<string, number> = {};
    trackEvents(host, eventsA);

    const sA = () => host.state as unknown as StateView;
    await waitFor("compte à rebours", () => sA().phase === "countdown");
    assert(sA().countdown > 2, "compte à rebours de 3 s lancé à 2 joueurs");
    await waitFor("début de partie", () => sA().phase === "playing", 5_000);
    assert(true, "partie démarrée");

    // ── Commande refusée ────────────────────────────────────────
    host.send("evolve");
    await waitFor("refus d'évolution", () => rejectedA.includes("not_enough_xp"));
    assert(true, "commande invalide refusée par le serveur (not_enough_xp)");

    // ── Bots ────────────────────────────────────────────────────
    const pattern = [0, 0, 1, 2, 0, 1]; // mêlée, mêlée, distance, lourde, …
    let patternIndex = 0;
    let evolved = false;
    let reconnectTested = false;
    let lastDefenderSpawn = 0;
    let lastLog = 0;
    const start = Date.now();

    while (sA().phase === "playing") {
      if (Date.now() - start > MATCH_TIMEOUT_MS) throw new Error("La partie ne se termine pas");
      const state = sA();
      const me = state.players[0];
      const foe = state.players[1];
      if (!me || !foe) throw new Error("état incomplet");
      const age = AGES[me.age];

      // Attaquant
      if (age?.xpToNextAge != null && me.xp >= age.xpToNextAge) {
        host.send("evolve");
      }
      if (me.age > 0 && !evolved) {
        evolved = true;
        log(`l'attaquant passe à l'âge ${AGES[me.age]?.name} à t=${state.time.toFixed(1)} s`);
      }
      const slot = pattern[patternIndex % pattern.length] ?? 0;
      const unitId = age?.units[slot] ?? "clubman";
      const cost = getUnitDef(unitId)?.cost ?? 0;
      if (me.queue.length < 5 && me.gold >= cost) {
        host.send("spawn", { unitId });
        patternIndex++;
      }
      const turretId = age?.turrets[0];
      const freeSlot = me.turrets.findIndex((t) => t.turretId === "");
      if (turretId && freeSlot >= 0 && me.gold >= 400) host.send("buyTurret", { turretId });
      if (me.specialCooldown === 0 && state.units.size > 4) host.send("special");

      // Défenseur : une unité de mêlée toutes les 6 s (temps de jeu)
      const foeAge = AGES[foe.age];
      if (state.time - lastDefenderSpawn > 6 && foeAge) {
        guest.send("spawn", { unitId: foeAge.units[0] });
        lastDefenderSpawn = state.time;
      }

      // Coupure réseau du défenseur puis reconnexion manuelle
      if (!reconnectTested && state.time > 8) {
        reconnectTested = true;
        const token = guest.reconnectionToken;
        guest.reconnection.enabled = false;
        await guest.leave(false);
        await waitFor("détection de la coupure", () => sA().reconnectTimeout > 0);
        const frozen = sA().time;
        await sleep(600);
        assert(sA().time === frozen, "partie en pause pendant la déconnexion");
        guest = quiet(await clientB.reconnect(token), guestMessages);
        await waitFor("reprise", () => sA().reconnectTimeout === 0 && sA().time > frozen);
        assert(true, "reconnexion acceptée, la partie reprend");
      }

      if (Date.now() - lastLog > 5_000) {
        lastLog = Date.now();
        log(
          `t=${state.time.toFixed(0)}s  PV bases ${Math.ceil(me.baseHp)} / ${Math.ceil(foe.baseHp)}  ` +
            `or ${me.gold}/${foe.gold}  XP ${me.xp}/${foe.xp}  unités ${state.units.size}`,
        );
      }
      await sleep(100);
    }

    // ── Fin de partie ───────────────────────────────────────────
    const end = sA();
    log(`fin à t=${end.time.toFixed(1)} s : gagnant ${end.winner}, raison ${end.endReason}`);
    assert(end.phase === "ended", "la partie est terminée");
    assert(end.winner === 0, "l'attaquant (joueur 0) gagne");
    assert(end.endReason === "base_destroyed", "victoire par destruction de la base");
    assert((end.players[1]?.baseHp ?? 1) <= 0, "la base du défenseur est à 0 PV");
    assert((eventsA.spawn ?? 0) > 0 && (eventsA.death ?? 0) > 0, "événements spawn/death reçus");
    assert((eventsA.gameOver ?? 0) === 1, "événement gameOver reçu une fois");

    host.send("spawn", { unitId: "clubman" });
    await waitFor("refus après la fin", () => rejectedA.includes("not_playing"));
    assert(true, "commandes refusées après la fin");

    // ── Revanche ────────────────────────────────────────────────
    host.send("rematch");
    guest.send("rematch");
    await waitFor("revanche", () => sA().phase === "countdown");
    assert(
      sA().winner === -1 && sA().players[1]?.baseHp === 1000,
      "revanche : nouvelle partie réinitialisée",
    );

    await host.leave(true);
    await guest.leave(true);
    log(`événements reçus par l'attaquant : ${JSON.stringify(eventsA)}`);
    log("SUCCÈS : partie complète jouée de bout en bout");
  } catch (err) {
    console.error(`[e2e] ${(err as Error).message}`);
    exitCode = 1;
  } finally {
    server.kill("SIGTERM");
    await sleep(300);
  }
  process.exit(exitCode);
}

await main();
