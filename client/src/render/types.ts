import type Phaser from "phaser";
import type { RemoteUnit } from "../net/types";

/**
 * Contrats de la couche de rendu. La scène ne manipule que ces interfaces ; chaque vue choisit
 * elle-même entre un sprite (asset fourni, voir docs/assets.md) et des formes géométriques.
 */
export interface UnitView {
  readonly id: number;
  /** Identifiant de données de l'unité (`clubman`…), pour choisir ses sons. */
  readonly unitId: string;
  /** Abscisse actuellement affichée (après interpolation). */
  readonly x: number;
  setX(x: number): void;
  setHp(hp: number): void;
  setAction(action: RemoteUnit["action"]): void;
  /** Coup reçu. */
  flash(): void;
  /** Animation d'attaque. */
  attack(): void;
  /** Mort : animation puis destruction. */
  die(): void;
  destroy(): void;
}

export interface BaseView {
  readonly x: number;
  setHp(hp: number, maxHp: number): void;
  setAge(age: number): void;
  /** Emplacements débloqués : id de tourelle par emplacement ("" = vide). */
  setTurrets(turretIds: readonly string[]): void;
  flash(): void;
  turretFire(slot: number): void;
  /** Point de départ des tirs d'un emplacement. */
  turretMuzzle(slot: number): { x: number; y: number };
}

export interface ProjectileOptions {
  fromX: number;
  fromY?: number;
  toX: number;
  color: number;
  /** Clé d'asset de projectile (`projectiles/<id>`), sinon un point coloré. */
  assetId?: string;
  big?: boolean;
}

export interface EffectsView {
  damageNumber(x: number, amount: number, color: number, high?: boolean): void;
  projectile(options: ProjectileOptions): void;
  impact(x: number, color: number): void;
  /** Début d'attaque spéciale : assombrit la zone touchée. */
  specialStart(specialId: string, fromX: number, toX: number): void;
  /** Une vague d'attaque spéciale tombe sur la zone. */
  specialPulse(specialId: string, fromX: number, toX: number): void;
  evolve(x: number, color: number): void;
}

export interface SceneryView {
  /** Le décor suit l'âge du joueur local. */
  setAge(age: number): void;
}

export interface ViewFactory {
  createUnit(scene: Phaser.Scene, unit: RemoteUnit): UnitView;
  createBase(scene: Phaser.Scene, player: 0 | 1): BaseView;
  createEffects(scene: Phaser.Scene): EffectsView;
  createScenery(scene: Phaser.Scene): SceneryView;
}
