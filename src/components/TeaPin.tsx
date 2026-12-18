import { cn } from "@/lib/cn";

interface TeaPinProps {
  selected: boolean;
  /** Shown above the pin while selected. */
  label?: string;
}

/** Map pin: ink by default, marigold and larger when selected. Shared by both map implementations. */
export function TeaPin({ selected, label }: TeaPinProps) {
  return (
    <span className="relative flex flex-col items-center">
      {selected && label && (
        <span className="mb-1 max-w-44 truncate rounded-plate border-2 border-ink bg-chalk px-2 py-0.5 text-xs font-semibold text-ink shadow">
          {label}
        </span>
      )}
      <svg
        viewBox="0 0 32 42"
        aria-hidden="true"
        className={cn(
          "origin-bottom drop-shadow transition-transform duration-150",
          selected ? "h-12 w-[37px] scale-110" : "h-9 w-7",
        )}
      >
        <path
          d="M16 40C16 40 3 26.5 3 15.5a13 13 0 0 1 26 0C29 26.5 16 40 16 40Z"
          fill={selected ? "var(--color-marigold)" : "var(--color-ink)"}
          stroke={selected ? "var(--color-ink)" : "var(--color-chalk)"}
          strokeWidth="2.5"
        />
        <path
          d="M10.5 10H21.5L20 21.3A1 1 0 0 1 19 22H13A1 1 0 0 1 12 21.3L10.5 10Z"
          fill={selected ? "var(--color-ink)" : "var(--color-chalk)"}
        />
      </svg>
    </span>
  );
}
