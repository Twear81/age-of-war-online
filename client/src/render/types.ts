import type Phaser from "phaser";
import type { RemoteUnit } from "../net/types";

/**
 * Contrats de la couche de rendu. La scène ne manipule que ces interfaces :
 * pour passer à des sprites, il suffit de fournir une autre `ViewFactory`.
 */
export interface UnitView {
  readonly id: number;
  /** Abscisse écran actuellement affichée (après interpolation). */
  readonly screenX: number;
  setScreenX(x: number): void;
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
  readonly screenX: number;
  setHp(hp: number, maxHp: number): void;
  setAge(age: number): void;
  setTurret(turretId: string): void;
  flash(): void;
  turretFire(): void;
}

export interface EffectsView {
  damageNumber(screenX: number, amount: number, color: number, high?: boolean): void;
  projectile(fromX: number, toX: number, color: number, fromTurret: boolean): void;
  impact(screenX: number, color: number): void;
}

export interface ViewFactory {
  createUnit(scene: Phaser.Scene, unit: RemoteUnit): UnitView;
  createBase(scene: Phaser.Scene, player: 0 | 1): BaseView;
  createEffects(scene: Phaser.Scene): EffectsView;
}
