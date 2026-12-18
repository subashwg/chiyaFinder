"use client";

import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Snap = "peek" | "half" | "full";

const ORDER: Snap[] = ["peek", "half", "full"];
// CSS heights for each stop, and the same stops in pixels for drag maths.
const CSS_HEIGHT: Record<Snap, string> = { peek: "30dvh", half: "56dvh", full: "calc(100dvh - 9rem)" };
const PIXELS: Record<Snap, (vh: number) => number> = {
  peek: (vh) => vh * 0.3,
  half: (vh) => vh * 0.56,
  full: (vh) => vh - 144,
};
const TAP_SLOP_PX = 6;

interface BottomSheetProps {
  snap: Snap;
  onSnapChange: (snap: Snap) => void;
  className?: string;
  children: ReactNode;
}

/**
 * Phone: a panel over the map with three stops, dragged by the handle or cycled with a tap.
 * Desktop (md and up): a plain column, with no handle and no fixed height.
 */
export function BottomSheet({ snap, onSnapChange, className, children }: BottomSheetProps) {
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);
  const moved = useRef(false);

  const clampHeight = (h: number) => Math.min(PIXELS.full(window.innerHeight), Math.max(PIXELS.peek(window.innerHeight) * 0.8, h));

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    drag.current = { startY: e.clientY, startHeight: sheetRef.current?.getBoundingClientRect().height ?? 0 };
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    const dy = d.startY - e.clientY;
    if (Math.abs(dy) > TAP_SLOP_PX) moved.current = true;
    if (moved.current) setDragHeight(clampHeight(d.startHeight + dy));
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d || !moved.current || dragHeight === null) return setDragHeight(null);
    const vh = window.innerHeight;
    const nearest = ORDER.reduce((best, s) => (Math.abs(PIXELS[s](vh) - dragHeight) < Math.abs(PIXELS[best](vh) - dragHeight) ? s : best));
    setDragHeight(null);
    onSnapChange(nearest);
  }

  function onClick() {
    // A drag ends with a click on the same button. Ignore that one.
    if (moved.current) {
      moved.current = false;
      return;
    }
    onSnapChange(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length] ?? "half");
  }

  const height = dragHeight !== null ? `${dragHeight}px` : CSS_HEIGHT[snap];

  return (
    <section
      ref={sheetRef}
      aria-label="Tea shops"
      style={{ "--sheet-h": height } as CSSProperties}
      className={cn(
        "flex h-[var(--sheet-h)] flex-col rounded-t-sheet border-t-2 border-ink bg-chalk shadow-lift",
        dragHeight === null && "transition-[height] duration-200 ease-out",
        "md:h-auto md:rounded-none md:border-t-2 md:shadow-none",
        className,
      )}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
        aria-label="Resize the results panel"
        aria-expanded={snap !== "peek"}
        className="flex h-8 w-full shrink-0 cursor-grab touch-none items-center justify-center md:hidden"
      >
        <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-ink/30" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
    </section>
  );
}
