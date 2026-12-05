import { describe, expect, it } from "vitest";
import { AGES, BALANCE, SPECIALS, TURRETS, UNITS } from "../src/data";
import {
  applyCommand,
  baseX,
  createGame,
  edgeDistance,
  forfeit,
  type GameState,
  holdsEnemyHalf,
  midField,
  roleMultiplier,
  spawnX,
  step,
  takeEvents,
} from "../src/sim";
import { DT, passiveGold, placeUnit, run } from "./helpers";

const clubman = UNITS.clubman!;
const slinger = UNITS.slinger!;
const dino = UNITS.dinoRider!;
const sling = TURRETS.slingTower!;
const catapult = TURRETS.rockCatapult!;
/** Dégâts du massier sur une unité lourde (contre). */
const clubOnHeavy = Math.round(clubman.damage * roleMultiplier("melee", "heavy"));

describe("or", () => {
  it("revenu passif lent pour les deux joueurs", () => {
    const s = run(createGame(), 10);
    expect(s.players[0].gold).toBeCloseTo(BALANCE.startingGold + passiveGold(10), 5);
    expect(s.players[1].gold).toBeCloseTo(BALANCE.startingGold + passiveGold(10), 5);
  });

  it("récompense en or et en XP quand on tue une unité ennemie", () => {
    const s = createGame();
    placeUnit(s, 0, "clubman", 500);
    const victim = placeUnit(s, 1, "clubman", 500 + clubman.size, 1); // au contact, 1 PV
    victim.cooldown = 1e6; // ne riposte pas
    step(s, DT);
    expect(s.units.filter((u) => u.owner === 1)).toHaveLength(0);
    expect(s.players[0].gold).toBeCloseTo(
      BALANCE.startingGold + passiveGold(DT) + clubman.goldReward,
      5,
    );
    // 1 dégât effectif infligé + récompense d'XP
    expect(s.players[0].xp).toBeCloseTo(1 * BALANCE.xpPerDamageDealt + clubman.xpReward, 5);
  });
});

describe("file de production", () => {
  it("les unités sortent une par une après leur temps de production", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "spawn", unitId: "clubman" });
    applyCommand(s, 0, { type: "spawn", unitId: "clubman" });

    run(s, clubman.buildTime - DT);
    expect(s.units).toHaveLength(0);
    step(s, DT);
    expect(s.units).toHaveLength(1);
    expect(s.units[0]?.x).toBeCloseTo(spawnX(0) + clubman.speed * DT, 5);
    expect(s.players[0].queue).toHaveLength(1);

    run(s, clubman.buildTime);
    expect(s.units).toHaveLength(2);
    expect(s.players[0].queue).toHaveLength(0);
  });

  it("une unité prête attend que le point d'apparition soit libre", () => {
    const s = createGame();
    placeUnit(s, 0, "dinoRider", spawnX(0)); // bloque l'apparition
    s.units[0]!.action = "idle";
    s.players[0].queue.push({ unitId: "clubman", remaining: 0 });
    // On immobilise le dino derrière une base adverse fictive : on le replace à chaque pas.
    for (let i = 0; i < 5; i++) {
      s.units[0]!.x = spawnX(0);
      step(s, DT);
    }
    expect(s.units).toHaveLength(1);
    expect(s.players[0].queue[0]?.remaining).toBe(0);
    run(s, 2); // le dino avance, la place se libère
    expect(s.units).toHaveLength(2);
  });

  it("émet un événement spawn", () => {
    const s = createGame();
    s.players[1].queue.push({ unitId: "slinger", remaining: DT });
    step(s, DT);
    expect(takeEvents(s)).toContainEqual(
      expect.objectContaining({ type: "spawn", owner: 1, x: spawnX(1) }),
    );
    expect(s.events).toEqual([]);
  });
});

describe("déplacement", () => {
  it("les unités avancent vers la base adverse à leur vitesse", () => {
    const s = createGame();
    const a = placeUnit(s, 0, "clubman", 300);
    const b = placeUnit(s, 1, "clubman", 900);
    run(s, 1);
    expect(a.x).toBeCloseTo(300 + clubman.speed, 5);
    expect(b.x).toBeCloseTo(900 - clubman.speed, 5);
    expect(a.action).toBe("walk");
  });

  it("s'arrêtent derrière l'allié de devant avec un espacement minimal", () => {
    const s = createGame();
    s.players[1].baseHp = 1e9;
    const front = placeUnit(s, 0, "dinoRider", baseX(1) - 300); // atteint la base adverse et s'y arrête
    const back = placeUnit(s, 0, "clubman", baseX(1) - 400);
    run(s, 10);
    expect(front.action).toBe("attack");
    const gap = edgeDistance(front.x, dino.size, back.x, clubman.size);
    expect(gap).toBeCloseTo(BALANCE.allyGap, 5);
    expect(back.x).toBeLessThan(front.x);
    expect(back.action).toBe("idle");
  });

  it("ne traversent jamais un ennemi", () => {
    const s = createGame();
    const a = placeUnit(s, 0, "dinoRider", 550);
    const b = placeUnit(s, 1, "dinoRider", 650);
    a.hp = b.hp = 1e9; // combat infini
    run(s, 5);
    expect(a.x).toBeLessThan(b.x);
    expect(edgeDistance(a.x, dino.size, b.x, dino.size)).toBeGreaterThanOrEqual(-1e-9);
  });

  it("s'arrêtent devant la base adverse et l'attaquent", () => {
    const s = createGame();
    const a = placeUnit(s, 0, "clubman", baseX(1) - 300);
    run(s, 10);
    const dist = edgeDistance(a.x, clubman.size, baseX(1), BALANCE.baseWidth);
    expect(dist).toBeLessThanOrEqual(clubman.range);
    expect(dist).toBeGreaterThanOrEqual(0);
    expect(a.action).toBe("attack");
    expect(s.players[1].baseHp).toBeLessThan(1000);
  });
});

describe("combat", () => {
  it("une unité attaque le premier ennemi à portée, à sa cadence", () => {
    const s = createGame();
    placeUnit(s, 0, "clubman", 500);
    const target = placeUnit(s, 1, "dinoRider", 500 + (clubman.size + dino.size) / 2);
    step(s, DT); // attaque immédiate au contact
    expect(target.hp).toBe(dino.hp - clubOnHeavy); // le dino frappe aussi, mais pas lui-même
    run(s, clubman.attackCooldown - DT);
    expect(target.hp).toBe(dino.hp - clubOnHeavy); // pas encore rechargé
    step(s, DT);
    expect(target.hp).toBe(dino.hp - 2 * clubOnHeavy);
  });

  it("seuls les dégâts infligés rapportent de l'XP (encaisser ne rapporte rien)", () => {
    expect(BALANCE.xpPerDamageTaken).toBe(0);
    const s = createGame();
    placeUnit(s, 0, "clubman", 500);
    placeUnit(s, 1, "dinoRider", 500 + (clubman.size + dino.size) / 2);
    step(s, DT);
    expect(s.players[0].xp).toBeCloseTo(clubOnHeavy * BALANCE.xpPerDamageDealt, 5);
    expect(s.players[1].xp).toBeCloseTo(dino.damage * BALANCE.xpPerDamageDealt, 5);
  });

  it("les attaques d'un même pas sont simultanées (échange de coups mortels)", () => {
    const s = createGame();
    placeUnit(s, 0, "clubman", 500, 1);
    placeUnit(s, 1, "clubman", 500 + clubman.size, 1);
    step(s, DT);
    expect(s.units).toHaveLength(0);
    const deaths = takeEvents(s).filter((e) => e.type === "death");
    expect(deaths).toHaveLength(2);
  });

  it("une unité à distance tire par-dessus un allié qui la bloque", () => {
    const s = createGame();
    const blocker = placeUnit(s, 0, "dinoRider", 500);
    const archer = placeUnit(
      s,
      0,
      "slinger",
      500 - (dino.size + slinger.size) / 2 - BALANCE.allyGap,
    );
    const enemy = placeUnit(s, 1, "dinoRider", 500 + dino.size);
    blocker.hp = enemy.hp = 1e6;
    step(s, DT);
    expect(archer.action).toBe("attack");
    expect(enemy.hp).toBe(1e6 - dino.damage - slinger.damage);
    const events = takeEvents(s);
    expect(events).toContainEqual(
      expect.objectContaining({ type: "attack", attackerId: archer.id, ranged: true }),
    );
  });

  it("préfère une unité ennemie à la base quand les deux sont à portée", () => {
    const s = createGame();
    const front = baseX(1) - (BALANCE.baseWidth + slinger.size) / 2;
    placeUnit(s, 0, "slinger", front - 50);
    const defender = placeUnit(s, 1, "clubman", front - 50 + 60);
    defender.hp = 1e6;
    defender.cooldown = 1e6; // inoffensif
    step(s, DT);
    expect(defender.hp).toBe(1e6 - Math.round(slinger.damage * roleMultiplier("ranged", "melee")));
    expect(s.players[1].baseHp).toBe(1000);
  });

  it("les PV de la base ne descendent pas sous zéro", () => {
    const s = createGame();
    s.players[1].baseHp = 3;
    placeUnit(s, 0, "dinoRider", baseX(1) - (BALANCE.baseWidth + dino.size) / 2);
    step(s, DT);
    expect(s.players[1].baseHp).toBe(0);
  });
});

describe("tourelle", () => {
  it("tire sur l'ennemi le plus proche à portée", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    const near = placeUnit(s, 1, "dinoRider", baseX(0) + 150);
    const far = placeUnit(s, 1, "dinoRider", baseX(0) + 200);
    near.cooldown = far.cooldown = 1e6;
    step(s, DT);
    expect(near.hp).toBe(dino.hp - sling.damage);
    expect(far.hp).toBe(dino.hp);
    expect(takeEvents(s)).toContainEqual(
      expect.objectContaining({ type: "attack", attackerId: null, owner: 0 }),
    );
  });

  it("ne tire pas hors de portée et respecte sa cadence", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    const target = placeUnit(s, 1, "dinoRider", baseX(0) + 600);
    target.cooldown = 1e6;
    s.units[0]!.hp = 1e6;
    // Immobile, hors de portée
    for (let i = 0; i < 10; i++) {
      target.x = baseX(0) + 600;
      step(s, DT);
    }
    expect(target.hp).toBe(1e6);
    target.x = baseX(0) + 100;
    step(s, DT);
    step(s, DT);
    expect(target.hp).toBe(1e6 - sling.damage); // un seul tir sur deux pas
  });

  it("tuer avec la tourelle rapporte or et XP", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    const goldAfterBuy = s.players[0].gold;
    placeUnit(s, 1, "clubman", baseX(0) + 120, 5);
    step(s, DT);
    expect(s.units).toHaveLength(0);
    expect(s.players[0].gold).toBeCloseTo(goldAfterBuy + passiveGold(DT) + clubman.goldReward, 5);
  });
});

describe("emplacements de tourelle", () => {
  it("chaque tourelle installée tire indépendamment", () => {
    const s = createGame();
    s.players[0].gold = 1e6;
    applyCommand(s, 0, { type: "buySlot" });
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    applyCommand(s, 0, { type: "buyTurret", turretId: "rockCatapult" });
    const target = placeUnit(s, 1, "dinoRider", baseX(0) + 150, 1e6);
    target.cooldown = 1e6;
    takeEvents(s);
    step(s, DT);
    expect(target.hp).toBe(1e6 - sling.damage - catapult.damage);
    const slots = takeEvents(s)
      .filter((e) => e.type === "attack" && e.attackerId === null)
      .map((e) => (e.type === "attack" ? e.turretSlot : -1));
    expect(slots).toEqual([0, 1]);
  });
});

describe("attaque spéciale", () => {
  const def = SPECIALS.meteorShower!;
  /** Partie où la jauge du joueur 0 est déjà pleine. */
  const ready = () => {
    const s = createGame();
    s.players[0].specialCooldown = 0;
    return s;
  };

  it("la jauge démarre vide : impossible de lancer l'attaque en début de partie", () => {
    const s = createGame();
    expect(applyCommand(s, 0, { type: "special" }).ok).toBe(false);
  });

  it("frappe une zone de sa largeur placée sur l'ennemi le plus avancé, ni les alliés, ni la base", () => {
    const s = ready();
    const lead = placeUnit(s, 1, "dinoRider", 700, 1e6); // le plus proche de la base du joueur 0
    const inZone = placeUnit(
      s,
      1,
      "dinoRider",
      700 + def.width - BALANCE.specialZoneLead - 60,
      1e6,
    );
    const behind = placeUnit(s, 1, "dinoRider", 700 + def.width + 100, 1e6); // derrière la zone
    const ally = placeUnit(s, 0, "dinoRider", 650, 1e6);
    for (const u of s.units) u.cooldown = 1e6;
    s.players[1].specialCooldown = 1e6;
    applyCommand(s, 0, { type: "special" });
    const zone = s.specials[0]!;
    expect(zone.fromX).toBe(700 - BALANCE.specialZoneLead);
    expect(zone.toX - zone.fromX).toBe(def.width);
    // Les unités sont figées pour que la zone reste comparable.
    for (let i = 0; i < def.pulses * def.pulseInterval * 20 + 4; i++) {
      for (const u of s.units) u.action = "attack";
      lead.x = 700;
      step(s, DT);
      lead.x = 700;
    }
    expect(lead.hp).toBeLessThanOrEqual(1e6 - def.damagePerPulse * def.pulses);
    expect(inZone.hp).toBeLessThan(1e6);
    expect(behind.hp).toBe(1e6);
    expect(ally.hp).toBe(1e6);
    expect(s.players[1].baseHp).toBe(AGES[0]!.baseMaxHp);
    expect(s.specials).toHaveLength(0);
  });

  it("la zone reste entre les deux bases, et part de sa base sans ennemi", () => {
    const s = ready();
    applyCommand(s, 0, { type: "special" });
    expect(s.specials[0]).toMatchObject({ fromX: baseX(0), toX: baseX(0) + def.width });
    const t = createGame();
    t.players[1].specialCooldown = 0;
    placeUnit(t, 0, "clubman", baseX(1) - 50);
    applyCommand(t, 1, { type: "special" });
    expect(t.specials[0]).toMatchObject({ fromX: baseX(1) - def.width, toX: baseX(1) });
  });

  it("les vagues tombent à intervalle régulier et émettent un événement chacune", () => {
    const s = ready();
    applyCommand(s, 0, { type: "special" });
    takeEvents(s);
    run(s, def.pulseInterval - DT);
    expect(takeEvents(s).filter((e) => e.type === "specialPulse")).toHaveLength(0);
    run(s, def.pulseInterval * (def.pulses - 1) + DT);
    expect(takeEvents(s).filter((e) => e.type === "specialPulse")).toHaveLength(def.pulses);
  });

  it("les kills de l'attaque spéciale rapportent or et XP", () => {
    const s = ready();
    placeUnit(s, 1, "clubman", baseX(0) + 300, 1);
    const gold = s.players[0].gold;
    applyCommand(s, 0, { type: "special" });
    run(s, def.pulseInterval);
    expect(s.units).toHaveLength(0);
    expect(s.players[0].gold).toBeGreaterThanOrEqual(gold + clubman.goldReward);
  });

  it("la recharge diminue lentement avec le temps de jeu", () => {
    const s = ready();
    applyCommand(s, 0, { type: "special" });
    run(s, 10);
    expect(s.players[0].specialCooldown).toBeCloseTo(def.cooldown - 10, 5);
    run(s, def.cooldown);
    expect(s.players[0].specialCooldown).toBe(0);
    expect(applyCommand(s, 0, { type: "special" }).ok).toBe(true);
  });

  it("les dégâts infligés par ses unités remplissent la jauge", () => {
    const s = createGame();
    const start = s.players[0].specialCooldown;
    placeUnit(s, 0, "clubman", 500);
    const target = placeUnit(s, 1, "clubman", 500 + clubman.size, 1e6);
    target.cooldown = 1e6;
    step(s, DT);
    const expected = start - DT - (clubman.damage / def.chargeDamage) * def.cooldown;
    expect(s.players[0].specialCooldown).toBeCloseTo(expected, 5);
    // Infliger `chargeDamage` recharge entièrement l'attaque.
    target.hp = 1e9;
    for (let i = 0; i < 2000 && s.players[0].specialCooldown > 0; i++) step(s, DT);
    expect(s.players[0].specialCooldown).toBe(0);
    expect(s.time).toBeLessThan(def.cooldown * 0.6); // un seul massier divise déjà l'attente par deux
  });

  it("les tirs de tourelle ne remplissent pas la jauge", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret", turretId: "slingTower" });
    const target = placeUnit(s, 1, "dinoRider", baseX(0) + 150, 1e6);
    target.cooldown = 1e6;
    const start = s.players[0].specialCooldown;
    step(s, DT);
    expect(target.hp).toBe(1e6 - sling.damage);
    expect(s.players[0].specialCooldown).toBeCloseTo(start - DT, 5);
  });
});

describe("récompenser l'attaque", () => {
  it("les coups portés à la base adverse rapportent de l'or", () => {
    const s = createGame();
    placeUnit(s, 0, "clubman", baseX(1) - (BALANCE.baseWidth + clubman.size) / 2);
    const gold = s.players[0].gold;
    step(s, DT);
    expect(s.players[1].baseHp).toBe(AGES[0]!.baseMaxHp - clubman.damage);
    expect(s.players[0].gold).toBeCloseTo(
      gold +
        passiveGold(DT) * (1 + BALANCE.frontIncomeBonus) +
        clubman.damage * BALANCE.baseDamageGold,
      5,
    );
  });

  it("tenir la moitié adverse du terrain augmente le revenu passif", () => {
    const s = createGame();
    const scout = placeUnit(s, 0, "clubman", midField() - 10);
    scout.action = "attack";
    expect(holdsEnemyHalf(s, 0)).toBe(false);
    s.units[0]!.x = midField() + 10;
    expect(holdsEnemyHalf(s, 0)).toBe(true);
    expect(holdsEnemyHalf(s, 1)).toBe(false);
    const gold0 = s.players[0].gold;
    const gold1 = s.players[1].gold;
    step(s, DT);
    expect(s.players[0].gold - gold0).toBeCloseTo(
      passiveGold(DT) * (1 + BALANCE.frontIncomeBonus),
      5,
    );
    expect(s.players[1].gold - gold1).toBeCloseTo(passiveGold(DT), 5);
  });

  it("une unité tuée rapporte moins que son prix", () => {
    for (const unit of Object.values(UNITS)) expect(unit.goldReward).toBeLessThan(unit.cost);
  });
});

describe("contres entre rôles", () => {
  it("mêlée > lourd, distance > mêlée, lourd > distance", () => {
    expect(roleMultiplier("melee", "heavy")).toBeGreaterThan(1);
    expect(roleMultiplier("ranged", "melee")).toBeGreaterThan(1);
    expect(roleMultiplier("heavy", "ranged")).toBeGreaterThan(1);
    expect(roleMultiplier("heavy", "melee")).toBe(1);
    expect(roleMultiplier("elite", "melee")).toBe(1);
  });

  it("une unité lourde éclabousse les ennemis collés à sa cible", () => {
    const s = createGame();
    placeUnit(s, 0, "dinoRider", 500);
    const front = placeUnit(s, 1, "clubman", 500 + (dino.size + clubman.size) / 2, 1e6);
    const back = placeUnit(
      s,
      1,
      "slinger",
      front.x + (clubman.size + slinger.size) / 2 + BALANCE.allyGap,
      1e6,
    );
    const far = placeUnit(s, 1, "slinger", front.x + 200, 1e6);
    front.cooldown = back.cooldown = far.cooldown = 1e6;
    step(s, DT);
    expect(front.hp).toBe(1e6 - dino.damage);
    const splash = Math.round(
      dino.damage * BALANCE.heavySplashRatio * roleMultiplier("heavy", "ranged"),
    );
    expect(back.hp).toBe(1e6 - splash);
    expect(far.hp).toBe(1e6);
  });
});

describe("limite d'unités sur le terrain", () => {
  it(`la production attend tant que ${BALANCE.maxUnitsOnField} unités sont en jeu`, () => {
    const s = createGame();
    for (let i = 0; i < BALANCE.maxUnitsOnField; i++) {
      placeUnit(s, 0, "clubman", 700 + i * 30, 1e6).cooldown = 1e6;
    }
    s.players[0].gold = 1e6;
    applyCommand(s, 0, { type: "spawn", unitId: "clubman" });
    for (const u of s.units) u.action = "attack";
    run(s, clubman.buildTime + 1);
    expect(s.units.filter((u) => u.owner === 0)).toHaveLength(BALANCE.maxUnitsOnField);
    expect(s.players[0].queue).toHaveLength(1);
    s.units.pop();
    run(s, DT * 2);
    expect(s.units.filter((u) => u.owner === 0)).toHaveLength(BALANCE.maxUnitsOnField);
    expect(s.players[0].queue).toHaveLength(0);
  });
});

describe("âges", () => {
  it("le revenu passif dépend de l'âge", () => {
    const s = createGame();
    s.players[0].age = 3;
    run(s, 10);
    expect(s.players[0].gold).toBeCloseTo(BALANCE.startingGold + passiveGold(10, 3), 5);
    expect(s.players[1].gold).toBeCloseTo(BALANCE.startingGold + passiveGold(10, 0), 5);
  });

  it("le dernier âge propose une unité d'élite (touche 4)", () => {
    const last = AGES[AGES.length - 1]!;
    expect(last.units).toHaveLength(4);
    expect(UNITS[last.units[3]!]?.role).toBe("elite");
    for (const age of AGES.slice(0, -1)) expect(age.units).toHaveLength(3);
  });

  it("chaque âge est nettement plus fort que le précédent", () => {
    for (let a = 1; a < AGES.length; a++) {
      const prev = UNITS[AGES[a - 1]!.units[0]!]!;
      const cur = UNITS[AGES[a]!.units[0]!]!;
      expect(cur.hp * cur.damage).toBeGreaterThan(prev.hp * prev.damage * 5);
      expect(AGES[a]!.baseMaxHp).toBeGreaterThan(AGES[a - 1]!.baseMaxHp);
    }
  });
});

describe("victoire", () => {
  function nearlyDead(): GameState {
    const s = createGame();
    s.players[1].baseHp = 5;
    placeUnit(s, 0, "dinoRider", baseX(1) - (BALANCE.baseWidth + dino.size) / 2);
    return s;
  }

  it("la partie se termine quand une base tombe à 0 PV", () => {
    const s = nearlyDead();
    step(s, DT);
    expect(s.phase).toBe("ended");
    expect(s.winner).toBe(0);
    expect(s.endReason).toBe("base_destroyed");
    expect(takeEvents(s)).toContainEqual({ type: "gameOver", winner: 0, reason: "base_destroyed" });
  });

  it("après la fin, la simulation est figée et les commandes refusées", () => {
    const s = nearlyDead();
    step(s, DT);
    const frozen = JSON.parse(JSON.stringify(s));
    run(s, 5);
    expect(s).toEqual(frozen);
    expect(applyCommand(s, 0, { type: "spawn", unitId: "clubman" })).toEqual({
      ok: false,
      reason: "not_playing",
    });
  });

  it("match nul si les deux bases tombent au même pas", () => {
    const s = nearlyDead();
    s.players[0].baseHp = 5;
    placeUnit(s, 1, "dinoRider", baseX(0) + (BALANCE.baseWidth + dino.size) / 2);
    step(s, DT);
    expect(s.phase).toBe("ended");
    expect(s.winner).toBeNull();
    expect(s.endReason).toBe("draw");
  });

  it("l'abandon donne la victoire à l'adversaire", () => {
    const s = createGame();
    forfeit(s, 1);
    expect(s.phase).toBe("ended");
    expect(s.winner).toBe(0);
    expect(s.endReason).toBe("forfeit");
  });
});

describe("déterminisme et partie complète", () => {
  /** Bot simple : achète l'unité la plus chère abordable, évolue dès que possible. */
  function playBot(s: GameState, player: 0 | 1, units: string[]) {
    applyCommand(s, player, { type: "evolve" });
    for (const unitId of units) {
      if (applyCommand(s, player, { type: "spawn", unitId }).ok) break;
    }
  }

  function simulateMatch(): GameState {
    const s = createGame();
    for (let i = 0; i < 20 * 60 * 25 && s.phase === "playing"; i++) {
      applyCommand(s, 0, { type: "special" });
      playBot(s, 0, [...(AGES[s.players[0].age]?.units ?? [])].reverse());
      if (i % 40 === 0) playBot(s, 1, [AGES[s.players[1].age]?.units[0] ?? "clubman"]);
      step(s, DT);
      takeEvents(s);
    }
    return s;
  }

  it("deux parties aux entrées identiques produisent exactement le même état", () => {
    expect(simulateMatch()).toEqual(simulateMatch());
  });

  it("une partie entre bots se termine par une victoire", () => {
    const s = simulateMatch();
    expect(s.phase).toBe("ended");
    expect(s.winner).toBe(0);
  });
});
