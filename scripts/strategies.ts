/**
 * Tournoi de stratégies (hors tests) : chaque bot affronte tous les autres dans la simulation pure.
 * Sert à vérifier qu'aucune stratégie simple ne gagne à tous les coups. `npx tsx scripts/strategies.ts`.
 */
import {
  AGES,
  applyCommand,
  createGame,
  type GameState,
  getUnitDef,
  nextSlotCost,
  step,
  takeEvents,
} from "@aow/shared";

type Bot = (s: GameState, p: 0 | 1, i: number) => void;
const units = (s: GameState, p: 0 | 1) => AGES[s.players[p].age]!.units;
const spawn = (s: GameState, p: 0 | 1, id?: string) =>
  !!id && applyCommand(s, p, { type: "spawn", unitId: id }).ok;
const bots: Record<string, Bot> = {
  // la plus grosse unité + archers derrière
  bigArchers: (s, p, i) => {
    applyCommand(s, p, { type: "evolve" });
    applyCommand(s, p, { type: "special" });
    const u = units(s, p);
    if (s.players[p].queue.length < 2) {
      if (i % 2 === 0) spawn(s, p, u[2]);
      else spawn(s, p, u[1]);
    }
  },
  // tortue : tourelles max, quelques mêlées
  turtle: (s, p, i) => {
    applyCommand(s, p, { type: "evolve" });
    applyCommand(s, p, { type: "special" });
    const pl = s.players[p];
    const tur = AGES[pl.age]!.turrets;
    for (let slot = 0; slot < pl.turrets.length; slot++) {
      const cur = pl.turrets[slot];
      if (!cur || !(tur as readonly string[]).includes(cur.turretId)) {
        if (cur) applyCommand(s, p, { type: "sellTurret", slot });
        applyCommand(s, p, { type: "buyTurret", turretId: tur[2] }) ||
          applyCommand(s, p, { type: "buyTurret", turretId: tur[1] }) ||
          applyCommand(s, p, { type: "buyTurret", turretId: tur[0] });
      }
    }
    const c = nextSlotCost(pl.turrets.length);
    if (c !== null && pl.gold > c * 1.5) applyCommand(s, p, { type: "buySlot" });
    if (i % 60 === 0) spawn(s, p, units(s, p)[0]);
  },
  // mix équilibré : mêlée devant, distance, lourd de temps en temps
  mix: (s, p, i) => {
    applyCommand(s, p, { type: "evolve" });
    applyCommand(s, p, { type: "special" });
    const u = units(s, p);
    const pl = s.players[p];
    if (pl.queue.length < 2) {
      const k = Math.floor(i / 20) % 4;
      spawn(s, p, u[k === 3 ? 2 : k === 2 ? 1 : 0]);
    }
  },
  // joueur qui réfléchit : contre le rôle ennemi le plus présent
  counter: (s, p, i) => {
    applyCommand(s, p, { type: "evolve" });
    applyCommand(s, p, { type: "special" });
    const u = units(s, p);
    const pl = s.players[p];
    if (pl.queue.length >= 2) return;
    const roles: Record<string, number> = { melee: 0, ranged: 0, heavy: 0, elite: 0 };
    for (const x of s.units) if (x.owner !== p) roles[getUnitDef(x.unitId)!.role]! += 1;
    const top = Object.entries(roles).sort((a, b) => b[1] - a[1])[0]!;
    const pick =
      top[1] === 0
        ? i % 3 === 0
          ? u[1]
          : u[0]
        : top[0] === "heavy" || top[0] === "elite"
          ? u[0]
          : top[0] === "melee"
            ? i % 2
              ? u[1]
              : u[0]
            : u[2];
    spawn(s, p, pick);
  },
  // spam de la plus chère abordable
  rich: (s, p) => {
    applyCommand(s, p, { type: "evolve" });
    applyCommand(s, p, { type: "special" });
    for (const id of [...units(s, p)].reverse()) if (spawn(s, p, id)) break;
  },
};
function play(a: string, b: string) {
  const s = createGame();
  for (let i = 0; i < 20 * 60 * 30 && s.phase === "playing"; i++) {
    bots[a]!(s, 0, i);
    bots[b]!(s, 1, i);
    step(s, 1 / 20);
    takeEvents(s);
  }
  return `${a} vs ${b}: ${s.phase === "ended" ? (s.winner === 0 ? a : s.winner === 1 ? b : "nul") : "pas fini"} à ${Math.round(s.time)}s âges ${s.players[0].age}/${s.players[1].age}`;
}
const names = Object.keys(bots);
for (const a of names) for (const b of names) if (a !== b) console.log(play(a, b));
