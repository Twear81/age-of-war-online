import { describe, expect, it } from "vitest";
import { AGES, BALANCE, TURRETS, UNITS } from "../src/data";
import { applyCommand, createGame, takeEvents } from "../src/sim";

describe("createGame", () => {
  it("initialise deux joueurs identiques", () => {
    const s = createGame();
    expect(s.phase).toBe("playing");
    for (const p of s.players) {
      expect(p.gold).toBe(BALANCE.startingGold);
      expect(p.xp).toBe(0);
      expect(p.age).toBe(0);
      expect(p.baseHp).toBe(AGES[0]?.baseMaxHp);
      expect(p.queue).toEqual([]);
      expect(p.turret).toBeNull();
    }
    expect(s.units).toEqual([]);
  });

  it("l'état est sérialisable en JSON sans perte", () => {
    const s = createGame();
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe("commande spawn", () => {
  it("débite l'or et ajoute l'unité à la file", () => {
    const s = createGame();
    const res = applyCommand(s, 0, { type: "spawn", unitId: "clubman" });
    expect(res).toEqual({ ok: true });
    expect(s.players[0].gold).toBe(BALANCE.startingGold - (UNITS.clubman?.cost ?? 0));
    expect(s.players[0].queue).toEqual([
      { unitId: "clubman", remaining: UNITS.clubman?.buildTime },
    ]);
    expect(s.players[1].queue).toEqual([]);
  });

  it("refuse une unité inconnue", () => {
    const s = createGame();
    expect(applyCommand(s, 0, { type: "spawn", unitId: "laserTank" })).toEqual({
      ok: false,
      reason: "unknown_unit",
    });
    expect(applyCommand(s, 0, { type: "spawn", unitId: "toString" })).toEqual({
      ok: false,
      reason: "unknown_unit",
    });
  });

  it("refuse une unité d'un autre âge", () => {
    const s = createGame();
    s.players[0].gold = 10_000;
    expect(applyCommand(s, 0, { type: "spawn", unitId: "swordsman" })).toEqual({
      ok: false,
      reason: "wrong_age",
    });
  });

  it("refuse si l'or est insuffisant, sans rien débiter", () => {
    const s = createGame();
    s.players[0].gold = 10;
    expect(applyCommand(s, 0, { type: "spawn", unitId: "clubman" })).toEqual({
      ok: false,
      reason: "not_enough_gold",
    });
    expect(s.players[0].gold).toBe(10);
    expect(s.players[0].queue).toHaveLength(0);
  });

  it(`limite la file à ${BALANCE.maxQueueSize} unités`, () => {
    const s = createGame();
    s.players[0].gold = 10_000;
    for (let i = 0; i < BALANCE.maxQueueSize; i++) {
      expect(applyCommand(s, 0, { type: "spawn", unitId: "clubman" }).ok).toBe(true);
    }
    expect(applyCommand(s, 0, { type: "spawn", unitId: "clubman" })).toEqual({
      ok: false,
      reason: "queue_full",
    });
  });
});

describe("commandes tourelle", () => {
  it("achète la tourelle de l'âge courant", () => {
    const s = createGame();
    expect(applyCommand(s, 0, { type: "buyTurret" })).toEqual({ ok: true });
    expect(s.players[0].turret?.turretId).toBe(AGES[0]?.turret);
    expect(s.players[0].gold).toBe(BALANCE.startingGold - (TURRETS.rockThrower?.cost ?? 0));
  });

  it("n'a qu'un emplacement", () => {
    const s = createGame();
    s.players[0].gold = 10_000;
    applyCommand(s, 0, { type: "buyTurret" });
    expect(applyCommand(s, 0, { type: "buyTurret" })).toEqual({
      ok: false,
      reason: "turret_slot_full",
    });
  });

  it("refuse l'achat sans or", () => {
    const s = createGame();
    s.players[0].gold = 5;
    expect(applyCommand(s, 0, { type: "buyTurret" })).toEqual({
      ok: false,
      reason: "not_enough_gold",
    });
  });

  it("revend pour 50 % du prix", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret" });
    const before = s.players[0].gold;
    expect(applyCommand(s, 0, { type: "sellTurret" })).toEqual({ ok: true });
    expect(s.players[0].turret).toBeNull();
    expect(s.players[0].gold).toBe(before + (TURRETS.rockThrower?.cost ?? 0) * 0.5);
  });

  it("refuse la revente sans tourelle", () => {
    const s = createGame();
    expect(applyCommand(s, 0, { type: "sellTurret" })).toEqual({ ok: false, reason: "no_turret" });
  });
});

describe("commande evolve", () => {
  const threshold = AGES[0]?.xpToNextAge ?? 0;

  it("refuse sans assez d'XP", () => {
    const s = createGame();
    s.players[0].xp = threshold - 1;
    expect(applyCommand(s, 0, { type: "evolve" })).toEqual({ ok: false, reason: "not_enough_xp" });
    expect(s.players[0].age).toBe(0);
  });

  it("passe à l'âge suivant, augmente les PV de base et émet un événement", () => {
    const s = createGame();
    s.players[0].xp = threshold;
    s.players[0].baseHp = 900; // base déjà abîmée
    expect(applyCommand(s, 0, { type: "evolve" })).toEqual({ ok: true });
    expect(s.players[0].age).toBe(1);
    expect(s.players[0].xp).toBe(threshold); // l'XP est cumulative, pas consommée
    const gain = (AGES[1]?.baseMaxHp ?? 0) - (AGES[0]?.baseMaxHp ?? 0);
    expect(s.players[0].baseHp).toBe(900 + gain);
    expect(takeEvents(s)).toContainEqual({ type: "evolve", player: 0, age: 1 });
  });

  it("débloque les unités et la tourelle du nouvel âge, bloque les anciennes", () => {
    const s = createGame();
    s.players[0].xp = threshold;
    s.players[0].gold = 10_000;
    applyCommand(s, 0, { type: "evolve" });
    expect(applyCommand(s, 0, { type: "spawn", unitId: "clubman" })).toEqual({
      ok: false,
      reason: "wrong_age",
    });
    expect(applyCommand(s, 0, { type: "spawn", unitId: "swordsman" }).ok).toBe(true);
    applyCommand(s, 0, { type: "buyTurret" });
    expect(s.players[0].turret?.turretId).toBe("ballista");
  });

  it("refuse au dernier âge", () => {
    const s = createGame();
    s.players[0].xp = 1e9;
    applyCommand(s, 0, { type: "evolve" });
    expect(applyCommand(s, 0, { type: "evolve" })).toEqual({ ok: false, reason: "max_age" });
  });
});
