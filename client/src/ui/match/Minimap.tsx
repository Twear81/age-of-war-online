import { BALANCE } from "@aow/shared";
import { useRef } from "preact/hooks";
import type { MatchSession } from "../../app/session";
import { cameraInput, cameraScroll } from "../../app/store";
import { centerOn } from "../../game/camera";
import { mirrorX, VIEW_WIDTH, WORLD_WIDTH } from "../../render/layout";

const WIDTH = 760;

/**
 * Mini-carte : tout le terrain, les unités, et le cadre de la caméra.
 * Cliquer ou glisser déplace la caméra (alternative au défilement par les bords, utilisable au tactile).
 */
export function Minimap({ session }: { session: MatchSession }) {
  const ref = useRef<HTMLDivElement>(null);
  // Colyseus mute l'état sur place : lire la version abonne ce composant à chaque patch.
  void session.version.value;
  const state = session.state;
  const seat = session.mySeat();
  const scale = WIDTH / WORLD_WIDTH;

  const moveTo = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const worldX = ((clientX - rect.left) / rect.width) * WORLD_WIDTH;
    cameraInput.target.value = centerOn(worldX, VIEW_WIDTH, WORLD_WIDTH);
  };

  const dots: preact.JSX.Element[] = [];
  state.units?.forEach((u) => {
    dots.push(
      <span
        key={u.id}
        class={`mm-unit owner-${u.owner}`}
        style={{ left: `${mirrorX(u.x, seat) * scale}px` }}
      />,
    );
  });

  return (
    <div
      ref={ref}
      class="minimap"
      data-ui
      data-testid="minimap"
      data-camera={Math.round(cameraScroll.value)}
      style={{ width: `${WIDTH}px` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        moveTo(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) moveTo(e.clientX);
      }}
    >
      {[0, 1].map((p) => (
        <span
          key={p}
          class={`mm-base owner-${p} ${p === seat ? "mine" : ""}`}
          style={{ left: `${mirrorX(BALANCE.baseX[p as 0 | 1], seat) * scale}px` }}
        />
      ))}
      {dots}
      <span
        class="mm-camera"
        style={{ left: `${cameraScroll.value * scale}px`, width: `${VIEW_WIDTH * scale}px` }}
      />
    </div>
  );
}
