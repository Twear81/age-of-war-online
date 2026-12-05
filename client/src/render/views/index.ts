import type { ViewFactory } from "../types";
import { BattleBaseView } from "./BaseView";
import { BattleEffects } from "./Effects";
import { BattleScenery } from "./Scenery";
import { BattleUnitView } from "./UnitView";

/**
 * Fabrique de rendu par défaut : chaque vue utilise l'asset correspondant s'il est fourni
 * (docs/assets.md) et retombe sur des formes géométriques sinon.
 */
export const defaultViewFactory: ViewFactory = {
  createUnit: (scene, unit) => new BattleUnitView(scene, unit),
  createBase: (scene, player) => new BattleBaseView(scene, player),
  createEffects: (scene) => new BattleEffects(scene),
  createScenery: (scene) => new BattleScenery(scene),
};
