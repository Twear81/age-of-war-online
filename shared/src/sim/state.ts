import { getAgeDef, getSpecialDef } from "../data";
import { BALANCE } from "../data/balance";
import type { GameState, PlayerState } from "./types";

function createPlayer(): PlayerState {
  return {
    gold: BALANCE.startingGold,
    xp: BALANCE.startingXp,
    age: 0,
    baseHp: getAgeDef(0).baseMaxHp,
    queue: [],
    turrets: [null],
    // La jauge démarre vide : il faut la remplir en combattant (ou attendre).
    specialCooldown: getSpecialDef(getAgeDef(0).special)?.cooldown ?? 0,
  };
}

/** Crée l'état initial d'une partie. */
export function createGame(): GameState {
  return {
    tick: 0,
    time: 0,
    phase: "playing",
    winner: null,
    endReason: null,
    players: [createPlayer(), createPlayer()],
    units: [],
    specials: [],
    nextId: 1,
    events: [],
  };
}
