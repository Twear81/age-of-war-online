/**
 * Génère les tableaux Markdown de docs/game-design.md à partir de shared/src/data.
 * `npx tsx scripts/design-tables.ts` puis coller la sortie dans la doc (règle : même commit).
 */
import { AGES, BALANCE, SPECIALS, TURRETS, UNITS } from "@aow/shared";

const fr = (n: number) => String(n).replace(".", ",");
const ROLE: Record<string, string> = {
  melee: "mêlée",
  ranged: "distance",
  heavy: "lourde",
  elite: "élite",
};

function table(head: string[], rows: (string | number)[][]): string {
  const cells = rows.map((r) => r.map((c) => (typeof c === "number" ? fr(c) : c)));
  const widths = head.map((h, i) => Math.max(h.length, ...cells.map((r) => String(r[i]).length)));
  const line = (r: string[]) => `| ${r.map((c, i) => c.padEnd(widths[i] ?? 0)).join(" | ")} |`;
  return [line(head), line(widths.map((w) => "-".repeat(w))), ...cells.map(line)].join("\n");
}

console.log("### Âges\n");
console.log(
  table(
    ["Âge", "Nom", "XP pour évoluer", "PV max base", "Or passif/s", "Attaque spéciale"],
    AGES.map((a, i) => [
      i,
      a.name,
      a.xpToNextAge ?? "—",
      a.baseMaxHp,
      a.passiveGoldPerSecond,
      SPECIALS[a.special]?.name ?? "?",
    ]),
  ),
);
console.log("\n### Unités\n");
console.log(
  table(
    [
      "Id",
      "Nom",
      "Âge",
      "Rôle",
      "Coût",
      "PV",
      "Dégâts",
      "Portée",
      "Rech.",
      "Vit.",
      "Prod.",
      "Or",
      "XP",
      "Larg.",
    ],
    Object.values(UNITS).map((u) => [
      u.id,
      u.name,
      u.age,
      ROLE[u.role] ?? u.role,
      u.cost,
      u.hp,
      u.damage,
      u.range,
      u.attackCooldown,
      u.speed,
      u.buildTime,
      u.goldReward,
      u.xpReward,
      u.size,
    ]),
  ),
);
console.log("\n### Tourelles\n");
console.log(
  table(
    ["Id", "Nom", "Âge", "Coût", "Dégâts", "Portée", "Rech. (s)", "DPS"],
    Object.values(TURRETS).map((t) => [
      t.id,
      t.name,
      t.age,
      t.cost,
      t.damage,
      t.range,
      t.attackCooldown,
      Math.round(t.damage / t.attackCooldown),
    ]),
  ),
);
console.log("\n### Attaques spéciales\n");
console.log(
  table(
    [
      "Id",
      "Nom",
      "Recharge (s)",
      "Charge (dégâts)",
      "Dégâts/vague",
      "Vagues",
      "Intervalle (s)",
      "Largeur",
    ],
    Object.values(SPECIALS).map((s) => [
      s.id,
      s.name,
      s.cooldown,
      s.chargeDamage,
      s.damagePerPulse,
      s.pulses,
      s.pulseInterval,
      s.width,
    ]),
  ),
);
console.log(
  `\nEmplacements de tourelle : 1 offert, puis ${BALANCE.turretSlotCosts.join(" / ")} or.`,
);
