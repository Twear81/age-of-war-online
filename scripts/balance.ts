/**
 * Banc d'essai d'équilibrage (hors tests) : fait jouer deux bots dans la simulation pure
 * et affiche le déroulé (âges, PV des bases, or). `npx tsx scripts/balance.ts [minutes]`.
 */
import { AGES, applyCommand, createGame, step, takeEvents } from "@aow/shared";

const DT = 1 / 20;
const minutes = Number(process.argv[2] ?? 20);
const s = createGame();
let lastLog = -60;
for (let i = 0; i < minutes * 60 * 20 && s.phase === "playing"; i++) {
  const [a, b] = s.players;
  // Bot 0 : agressif, unité la plus chère abordable, évolue, tourelles, spécial.
  applyCommand(s, 0, { type: "evolve" });
  applyCommand(s, 0, { type: "special" });
  for (const unitId of [...(AGES[a.age]?.units ?? [])].reverse()) {
    if (applyCommand(s, 0, { type: "spawn", unitId }).ok) break;
  }
  // Bot 1 : défensif, unité de mêlée toutes les 2 s, tourelle légère.
  applyCommand(s, 1, { type: "evolve" });
  if (i % 40 === 0) applyCommand(s, 1, { type: "spawn", unitId: AGES[b.age]?.units[0] ?? "" });
  applyCommand(s, 1, { type: "buyTurret", turretId: AGES[b.age]?.turrets[0] ?? "" });
  step(s, DT);
  takeEvents(s);
  if (s.time - lastLog >= 60) {
    lastLog = s.time;
    console.log(
      `t=${s.time.toFixed(0).padStart(4)}s  âges ${a.age}/${b.age}  PV ${Math.ceil(a.baseHp)}/${Math.ceil(b.baseHp)}  ` +
        `or ${Math.floor(a.gold)}/${Math.floor(b.gold)}  XP ${Math.floor(a.xp)}/${Math.floor(b.xp)}  unités ${s.units.length}`,
    );
  }
}
console.log(`fin t=${s.time.toFixed(1)}s phase=${s.phase} gagnant=${s.winner} (${s.endReason})`);
