import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export const Skeleton = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("animate-pulse rounded-xl bg-muted", className)} {...props} />
);

/** Structured list skeleton with fixed row heights to prevent layout shift while loading. */
export const CardListSkeleton = ({ rows = 4, rowHeight = "h-14" }: { rows?: number; rowHeight?: string }) => (
  <div className="space-y-2" aria-busy="true" aria-label="Loading content">
    {Array.from({ length: rows }, (_, i) => (
      <div
        key={i}
        className={cn("flex items-center justify-between gap-3 border border-[#B8C4CC] bg-white px-3 py-2", rowHeight)}
      >
        <div className="flex-1 space-y-1.5 min-w-0">
          <Skeleton className="h-3.5 w-40 rounded-none bg-[#D9E2EC]" />
          <Skeleton className="h-3 w-64 max-w-full rounded-none bg-[#E5ECF2]" />
        </div>
        <Skeleton className="h-5 w-16 shrink-0 rounded-none bg-[#D9E2EC]" />
      </div>
    ))}
  </div>
);

/** Structured table skeleton with fixed row heights to prevent layout shift while loading. */
export const TableSkeleton = ({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) => (
  <div className="border border-[#B8C4CC] bg-white overflow-hidden" aria-busy="true" aria-label="Loading table">
    <div className="grid gap-2 border-b border-[#B8C4CC] bg-[#EAF4F6] px-3 py-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols }, (_, c) => (
        <Skeleton key={c} className="h-3 w-20 rounded-none bg-[#CBD5E1]" />
      ))}
    </div>
    <div className="divide-y divide-[#E5E7EB]">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid gap-2 px-3 py-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className="h-3.5 w-full rounded-none bg-[#E5ECF2]" />
          ))}
        </div>
      ))}
    </div>
  </div>
);
