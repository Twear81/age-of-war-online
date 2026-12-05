import { getAgeDef } from "@aow/shared";
import type { MatchSession } from "../../app/session";
import { actionMenu } from "../../app/store";
import type { UiAction } from "./shortcuts";

/**
 * Traduit une action d'interface en commande réseau. Aucune règle n'est vérifiée ici :
 * le serveur valide tout et renvoie un refus explicite (affiché en toast).
 */
export function perform(session: MatchSession, action: UiAction): void {
  if (action.type === "menu") {
    actionMenu.value = action.menu;
    return;
  }
  if (session.state.phase !== "playing") return;
  const me = session.me();
  if (!me) return;
  const age = getAgeDef(me.age);

  switch (action.type) {
    case "spawn": {
      const unitId = age.units[action.index];
      if (unitId) session.send({ type: "spawn", unitId });
      break;
    }
    case "cancelSpawn":
      session.send({ type: "cancelSpawn", position: action.position });
      break;
    case "buyTurret": {
      const turretId = age.turrets[action.index];
      if (turretId) session.send({ type: "buyTurret", turretId });
      break;
    }
    case "sellTurret":
      session.send({ type: "sellTurret", slot: action.slot });
      break;
    case "buySlot":
      session.send({ type: "buySlot" });
      break;
    case "evolve":
      session.send({ type: "evolve" });
      break;
    case "special":
      session.send({ type: "special" });
      break;
  }
}
