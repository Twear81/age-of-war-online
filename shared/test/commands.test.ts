import { describe, expect, it } from "vitest";
import { AGES, BALANCE, MAX_TURRET_SLOTS, SPECIALS, TURRETS, UNITS } from "../src/data";
import { applyCommand, createGame, nextSlotCost, takeEvents } from "../src/sim";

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
      expect(p.turrets).toEqual([null]);
      // La jauge de l'attaque spéciale démarre vide.
      expect(p.specialCooldown).toBe(SPECIALS[AGES[0]!.special]!.cooldown);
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

describe("commande cancelSpawn", () => {
  it("retire l'unité de la file et rembourse tout, même en cours de production", () => {
    const s = createGame();
    s.players[0].gold = 1000;
    applyCommand(s, 0, { type: "spawn", unitId: "clubman" });
    applyCommand(s, 0, { type: "spawn", unitId: "slinger" });
    const head = s.players[0].queue[0];
    if (head) head.remaining = 0.1;
    const gold = s.players[0].gold;
    expect(applyCommand(s, 0, { type: "cancelSpawn", position: 0 })).toEqual({ ok: true });
    expect(s.players[0].gold).toBe(gold + (UNITS.clubman?.cost ?? 0) * BALANCE.cancelRefundRatio);
    expect(s.players[0].queue.map((q) => q.unitId)).toEqual(["slinger"]);
  });

  it("refuse une position vide ou invalide", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "spawn", unitId: "clubman" });
    for (const position of [1, -1, 0.5]) {
      expect(applyCommand(s, 0, { type: "cancelSpawn", position })).toEqual({
        ok: false,
        reason: "invalid_position",
      });
    }
    expect(applyCommand(s, 1, { type: "cancelSpawn", position: 0 })).toEqual({
      ok: false,
      reason: "invalid_position",
    });
    expect(s.players[0].queue).toHaveLength(1);
  });
});

describe("commandes tourelle", () => {
  const sling = TURRETS.slingTower!;

  it("achète une tourelle de l'âge courant dans le premier emplacement libre", () => {
    const s = createGame();
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" })).toEqual({ ok: true });
    expect(s.players[0].turrets).toEqual([{ turretId: "slingTower", cooldown: 0 }]);
    expect(s.players[0].gold).toBe(BALANCE.startingGold - sling.cost);
    expect(takeEvents(s)).toContainEqual({
      type: "turret",
      player: 0,
      slot: 0,
      turretId: "slingTower",
    });
  });

  it("chaque âge propose trois tourelles", () => {
    for (const age of AGES) {
      expect(age.turrets).toHaveLength(3);
      for (const id of age.turrets) expect(TURRETS[id]?.age).toBe(AGES.indexOf(age));
    }
  });

  it("refuse une tourelle inconnue ou d'un autre âge", () => {
    const s = createGame();
    s.players[0].gold = 1e6;
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "nope" })).toEqual({
      ok: false,
      reason: "unknown_turret",
    });
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "trebuchet" })).toEqual({
      ok: false,
      reason: "wrong_age",
    });
  });

  it("un seul emplacement au départ : refuse une deuxième tourelle", () => {
    const s = createGame();
    s.players[0].gold = 10_000;
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" })).toEqual({
      ok: false,
      reason: "no_free_slot",
    });
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower", slot: 0 })).toEqual({
      ok: false,
      reason: "slot_occupied",
    });
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower", slot: 1 })).toEqual({
      ok: false,
      reason: "invalid_slot",
    });
  });

  it("refuse l'achat sans or", () => {
    const s = createGame();
    s.players[0].gold = 5;
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" })).toEqual({
      ok: false,
      reason: "not_enough_gold",
    });
  });

  it("revend pour 50 % du prix et libère l'emplacement", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    const before = s.players[0].gold;
    expect(applyCommand(s, 0, { type: "sellTurret", slot: 0 })).toEqual({ ok: true });
    expect(s.players[0].turrets).toEqual([null]);
    expect(s.players[0].gold).toBe(before + sling.cost * 0.5);
  });

  it("refuse la revente d'un emplacement vide ou inexistant", () => {
    const s = createGame();
    expect(applyCommand(s, 0, { type: "sellTurret", slot: 0 })).toEqual({
      ok: false,
      reason: "slot_empty",
    });
    expect(applyCommand(s, 0, { type: "sellTurret", slot: 3 })).toEqual({
      ok: false,
      reason: "invalid_slot",
    });
  });
});

describe("commande buySlot", () => {
  it(`ajoute des emplacements aux prix croissants, jusqu'à ${MAX_TURRET_SLOTS}`, () => {
    const s = createGame();
    s.players[0].gold = 1e6;
    let spent = 0;
    for (let n = 1; n < MAX_TURRET_SLOTS; n++) {
      expect(nextSlotCost(n)).toBe(BALANCE.turretSlotCosts[n - 1]);
      expect(applyCommand(s, 0, { type: "buySlot" })).toEqual({ ok: true });
      spent += BALANCE.turretSlotCosts[n - 1] ?? 0;
    }
    expect(s.players[0].turrets).toHaveLength(MAX_TURRET_SLOTS);
    expect(s.players[0].gold).toBe(1e6 - spent);
    expect(nextSlotCost(MAX_TURRET_SLOTS)).toBeNull();
    expect(applyCommand(s, 0, { type: "buySlot" })).toEqual({ ok: false, reason: "max_slots" });
  });

  it("refuse sans or", () => {
    const s = createGame();
    s.players[0].gold = 10;
    expect(applyCommand(s, 0, { type: "buySlot" })).toEqual({
      ok: false,
      reason: "not_enough_gold",
    });
    expect(s.players[0].turrets).toHaveLength(1);
  });

  it("un nouvel emplacement accueille une deuxième tourelle", () => {
    const s = createGame();
    s.players[0].gold = 1e6;
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    applyCommand(s, 0, { type: "buySlot" });
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "boneBallista" })).toEqual({
      ok: true,
    });
    expect(s.players[0].turrets.map((t) => t?.turretId)).toEqual(["slingTower", "boneBallista"]);
  });
});

describe("commande special", () => {
  it("lance l'attaque spéciale de l'âge et démarre la recharge", () => {
    const s = createGame();
    const def = SPECIALS[AGES[0]!.special]!;
    expect(applyCommand(s, 0, { type: "special" })).toEqual({
      ok: false,
      reason: "special_cooldown",
    });
    s.players[0].specialCooldown = 0;
    expect(applyCommand(s, 0, { type: "special" })).toEqual({ ok: true });
    expect(s.players[0].specialCooldown).toBe(def.cooldown);
    expect(s.specials).toHaveLength(1);
    expect(takeEvents(s)).toContainEqual(
      expect.objectContaining({ type: "special", player: 0, specialId: def.id }),
    );
    expect(applyCommand(s, 0, { type: "special" })).toEqual({
      ok: false,
      reason: "special_cooldown",
    });
  });

  it("chaque âge a sa propre attaque spéciale", () => {
    const ids = AGES.map((a) => a.special);
    expect(new Set(ids).size).toBe(AGES.length);
    for (const id of ids) expect(SPECIALS[id]).toBeDefined();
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
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "crossbowTower" }).ok).toBe(true);
    expect(applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" }).ok).toBe(false);
  });

  it("traverse les cinq âges puis refuse au dernier", () => {
    const s = createGame();
    s.players[0].xp = 1e9;
    for (let i = 1; i < AGES.length; i++) applyCommand(s, 0, { type: "evolve" });
    expect(s.players[0].age).toBe(AGES.length - 1);
    expect(s.players[0].baseHp).toBe(AGES[AGES.length - 1]?.baseMaxHp);
    expect(applyCommand(s, 0, { type: "evolve" })).toEqual({ ok: false, reason: "max_age" });
  });
});
