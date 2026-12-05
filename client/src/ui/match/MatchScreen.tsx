import { useEffect, useRef } from "preact/hooks";
import type { MatchSession } from "../../app/session";
import { actionMenu, cameraInput, openMenu, screen } from "../../app/store";
import { createBattle } from "../../game/createBattle";
import { Stage } from "../Stage";
import { perform } from "./actions";
import { Hud } from "./Hud";
import { Overlays } from "./Overlays";
import { cameraDirection, resolveShortcut } from "./shortcuts";

/** Partie : canevas Phaser (champ de bataille) + interface DOM par-dessus. */
export function MatchScreen({ session }: { session: MatchSession }) {
  const canvasRef = useRef<HTMLDivElement>(null);

  // Cycle de vie du jeu Phaser, lié à celui de l'écran.
  useEffect(() => {
    const parent = canvasRef.current;
    if (!parent) return;
    const game = createBattle(parent, session);
    return () => {
      game.destroy(true);
      session.dispose();
      cameraInput.pointerX.value = null;
      cameraInput.left.value = false;
      cameraInput.right.value = false;
      cameraInput.target.value = null;
    };
  }, [session]);

  // Salon perdu : retour au menu avec un message.
  const closed = session.closed.value;
  useEffect(() => {
    if (closed) screen.value = { name: "menu", message: closed };
  }, [closed]);

  // Clavier : raccourcis d'actions et défilement de la caméra.
  useEffect(() => {
    const isTyping = (e: KeyboardEvent) =>
      (e.target as Element | null)?.closest?.("input, textarea");
    const down = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const dir = cameraDirection(e.code);
      if (dir) {
        cameraInput[dir].value = true;
        e.preventDefault();
        return;
      }
      if (e.repeat) return;
      const action = resolveShortcut(e.code, actionMenu.value);
      if (!action) return;
      e.preventDefault();
      perform(session, action);
    };
    const up = (e: KeyboardEvent) => {
      const dir = cameraDirection(e.code);
      if (dir) cameraInput[dir].value = false;
    };
    const blur = () => {
      cameraInput.left.value = false;
      cameraInput.right.value = false;
      cameraInput.pointerX.value = null;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [session]);

  return (
    <Stage
      canvasRef={canvasRef}
      onPointerMove={(x, overUi) => {
        cameraInput.pointerX.value = overUi ? null : x;
      }}
      onPointerLeave={() => {
        cameraInput.pointerX.value = null;
      }}
    >
      <Hud session={session} />
      <Overlays
        session={session}
        onQuit={() => {
          session.leave();
          openMenu();
        }}
      />
    </Stage>
  );
}
