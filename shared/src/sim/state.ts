import { getAgeDef } from "../data";
import { BALANCE } from "../data/balance";
import type { GameState, PlayerState } from "./types";

function createPlayer(): PlayerState {
  return {
    gold: BALANCE.startingGold,
    xp: BALANCE.startingXp,
    age: 0,
    baseHp: getAgeDef(0).baseMaxHp,
    queue: [],
    turret: null,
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
    nextId: 1,
    events: [],
  };
}
