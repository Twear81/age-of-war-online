import type { ActionMenu } from "../../app/store";

/** Action de l'interface, déclenchée par un bouton ou un raccourci clavier. */
export type UiAction =
  | { type: "spawn"; index: number }
  | { type: "cancelSpawn"; position: number }
  | { type: "buyTurret"; index: number }
  | { type: "sellTurret"; slot: number }
  | { type: "buySlot" }
  | { type: "evolve" }
  | { type: "special" }
  | { type: "menu"; menu: ActionMenu };

/** Index 0-3 pour les touches 1-4 (rangée du haut ou pavé numérique, indépendant de la disposition). */
function digit(code: string): number | null {
  const match = /^(?:Digit|Numpad)([1-4])$/.exec(code);
  return match ? Number(match[1]) - 1 : null;
}

/**
 * Raccourcis (on lit `KeyboardEvent.code` : touches physiques, même en AZERTY).
 * Les chiffres dépendent du sous-menu ouvert : unités par défaut, tourelles dans « Tourelles »,
 * emplacements dans « Vendre » — comme les boutons affichés à l'écran.
 */
export function resolveShortcut(code: string, menu: ActionMenu): UiAction | null {
  const n = digit(code);
  if (n !== null) {
    if (menu === "turrets") return n < 3 ? { type: "buyTurret", index: n } : null;
    if (menu === "sell") return { type: "sellTurret", slot: n };
    return { type: "spawn", index: n };
  }
  switch (code) {
    case "KeyU":
      return { type: "menu", menu: menu === "units" ? "root" : "units" };
    case "KeyT":
      return { type: "menu", menu: menu === "turrets" ? "root" : "turrets" };
    case "KeyV":
      return { type: "menu", menu: menu === "sell" ? "root" : "sell" };
    case "KeyP":
      return { type: "buySlot" };
    case "KeyE":
      return { type: "evolve" };
    case "Space":
    case "KeyF":
      return { type: "special" };
    case "Escape":
    case "Backspace":
      return menu === "root" ? null : { type: "menu", menu: "root" };
    default:
      return null;
  }
}

/** Touches de défilement de la caméra. */
export function cameraDirection(code: string): "left" | "right" | null {
  if (code === "ArrowLeft" || code === "KeyA") return "left";
  if (code === "ArrowRight" || code === "KeyD") return "right";
  return null;
}
