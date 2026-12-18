import { TeaGlass } from "./TeaGlass";

/** Wordmark and a one-line status of what the list is showing. */
export function Brand({ status }: { status: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-plate border-2 border-ink bg-marigold text-ink">
        <TeaGlass steam className="h-9 w-9" />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[26px] leading-none">ChiyaFinder</h1>
        <p data-testid="status-line" className="mt-1 truncate text-sm text-ink-soft">
          {status}
        </p>
      </div>
      <span lang="ne" aria-hidden="true" className="hidden font-display text-2xl text-ink/80 md:block">
        चिया
      </span>
    </div>
  );
}
