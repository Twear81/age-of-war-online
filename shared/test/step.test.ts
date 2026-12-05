import { describe, expect, it } from "vitest";
import { BALANCE, UNITS } from "../src/data";
import {
  applyCommand,
  baseX,
  createGame,
  edgeDistance,
  forfeit,
  type GameState,
  spawnX,
  step,
  takeEvents,
} from "../src/sim";
import { DT, passiveGold, placeUnit, run } from "./helpers";

const clubman = UNITS.clubman!;
const slinger = UNITS.slinger!;
const dino = UNITS.dinoRider!;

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
    const front = placeUnit(s, 0, "dinoRider", 1000); // atteint la base adverse et s'y arrête
    const back = placeUnit(s, 0, "clubman", 900);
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
    const a = placeUnit(s, 0, "clubman", 1000);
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
    expect(target.hp).toBe(dino.hp - clubman.damage - 0); // le dino frappe aussi, mais pas lui-même
    run(s, clubman.attackCooldown - DT);
    expect(target.hp).toBe(dino.hp - clubman.damage); // pas encore rechargé
    step(s, DT);
    expect(target.hp).toBe(dino.hp - 2 * clubman.damage);
  });

  it("les dégâts infligés et subis rapportent de l'XP aux deux joueurs", () => {
    const s = createGame();
    placeUnit(s, 0, "clubman", 500);
    placeUnit(s, 1, "dinoRider", 500 + (clubman.size + dino.size) / 2);
    step(s, DT);
    const dealtBy0 = clubman.damage;
    const dealtBy1 = dino.damage;
    expect(s.players[0].xp).toBeCloseTo(
      dealtBy0 * BALANCE.xpPerDamageDealt + dealtBy1 * BALANCE.xpPerDamageTaken,
      5,
    );
    expect(s.players[1].xp).toBeCloseTo(
      dealtBy1 * BALANCE.xpPerDamageDealt + dealtBy0 * BALANCE.xpPerDamageTaken,
      5,
    );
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
    expect(defender.hp).toBe(1e6 - slinger.damage);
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
    applyCommand(s, 0, { type: "buyTurret" });
    const near = placeUnit(s, 1, "dinoRider", baseX(0) + 150);
    const far = placeUnit(s, 1, "dinoRider", baseX(0) + 200);
    near.cooldown = far.cooldown = 1e6;
    step(s, DT);
    expect(near.hp).toBe(dino.hp - 10);
    expect(far.hp).toBe(dino.hp);
    expect(takeEvents(s)).toContainEqual(
      expect.objectContaining({ type: "attack", attackerId: null, owner: 0 }),
    );
  });

  it("ne tire pas hors de portée et respecte sa cadence", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret" });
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
    expect(target.hp).toBe(1e6 - 10); // un seul tir sur deux pas
  });

  it("tuer avec la tourelle rapporte or et XP", () => {
    const s = createGame();
    applyCommand(s, 0, { type: "buyTurret" });
    const goldAfterBuy = s.players[0].gold;
    placeUnit(s, 1, "clubman", baseX(0) + 120, 5);
    step(s, DT);
    expect(s.units).toHaveLength(0);
    expect(s.players[0].gold).toBeCloseTo(goldAfterBuy + passiveGold(DT) + clubman.goldReward, 5);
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
    for (let i = 0; i < 20 * 60 * 15 && s.phase === "playing"; i++) {
      const age0 =
        s.players[0].age === 0
          ? ["dinoRider", "slinger", "clubman"]
          : ["elephant", "archer", "swordsman"];
      playBot(s, 0, age0);
      if (i % 40 === 0) {
        const age1 = s.players[1].age === 0 ? ["clubman"] : ["swordsman"];
        playBot(s, 1, age1);
      }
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
