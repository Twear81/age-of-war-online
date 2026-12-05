import type { ComponentChildren, Ref } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../render/layout";

interface StageProps {
  /** Calque du canevas (rempli par Phaser), sous l'interface. */
  canvasRef?: Ref<HTMLDivElement>;
  children: ComponentChildren;
  onPointerMove?: (logicalX: number, overUi: boolean) => void;
  onPointerLeave?: () => void;
}

/**
 * Scène 16:9 qui remplit la fenêtre. L'interface est écrite en pixels logiques 1280×720
 * puis mise à l'échelle d'un bloc : elle reste alignée au pixel près sur le canevas Phaser.
 */
export function Stage({ canvasRef, children, onPointerMove, onPointerLeave }: StageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setScale(el.clientWidth / VIEW_WIDTH));
    observer.observe(el);
    setScale(el.clientWidth / VIEW_WIDTH);
    return () => observer.disconnect();
  }, []);

  return (
    <div class="viewport">
      <div
        class="stage"
        ref={stageRef}
        onPointerMove={(e) => {
          if (!onPointerMove || !stageRef.current) return;
          const rect = stageRef.current.getBoundingClientRect();
          const x = ((e.clientX - rect.left) * VIEW_WIDTH) / rect.width;
          const overUi = (e.target as Element | null)?.closest?.("[data-ui]") != null;
          onPointerMove(x, overUi);
        }}
        onPointerLeave={onPointerLeave}
      >
        <div class="canvas-layer" ref={canvasRef} />
        <div
          class="ui-layer"
          style={{
            width: `${VIEW_WIDTH}px`,
            height: `${VIEW_HEIGHT}px`,
            transform: `scale(${scale})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
