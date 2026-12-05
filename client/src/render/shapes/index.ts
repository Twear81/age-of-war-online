import type { ViewFactory } from "../types";
import { ShapeBaseView } from "./ShapeBaseView";
import { ShapeEffects } from "./ShapeEffects";
import { ShapeUnitView } from "./ShapeUnitView";

/** Fabrique du rendu minimaliste en formes géométriques (remplaçable par une fabrique de sprites). */
export const shapeViewFactory: ViewFactory = {
  createUnit: (scene, unit) => new ShapeUnitView(scene, unit),
  createBase: (scene, player) => new ShapeBaseView(scene, player),
  createEffects: (scene) => new ShapeEffects(scene),
};
