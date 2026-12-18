import { useId } from "react";

interface TeaGlassProps {
  /** 0 to 1: how full the glass is. Used as the rating glyph (rating / 5). */
  fill?: number;
  className?: string;
  /** Draw three wisps of steam above the glass. */
  steam?: boolean;
}

const GLASS = "M7 12H33L30.2 35.2A2 2 0 0 1 28.2 37H11.8A2 2 0 0 1 9.8 35.2L7 12Z";
const TOP = 12;
const BOTTOM = 37;

/**
 * A tumbler of chiya. As a rating it fills with milk tea in proportion to the score,
 * and with fill = 1 it doubles as the mark for the app and for shops without a photo.
 */
export function TeaGlass({ fill = 1, className = "h-5 w-5", steam = false }: TeaGlassProps) {
  const clipId = useId();
  const level = Math.min(1, Math.max(0, fill));
  const top = BOTTOM - (BOTTOM - TOP) * level;

  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <path d={GLASS} />
        </clipPath>
      </defs>
      {steam && (
        <g className="steam" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.9">
          <path d="M14 9c-2-2 2-3 0-6" />
          <path d="M20 9c-2-2 2-3 0-6" />
          <path d="M26 9c-2-2 2-3 0-6" />
        </g>
      )}
      <rect x="0" y={top} width="40" height="40" fill="var(--color-chai)" clipPath={`url(#${clipId})`} />
      {/* Foam line, only when there is something to foam. */}
      {level > 0.05 && level < 1 && (
        <rect x="0" y={top} width="40" height="2" fill="var(--color-chalk)" opacity="0.7" clipPath={`url(#${clipId})`} />
      )}
      <path d={GLASS} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}
