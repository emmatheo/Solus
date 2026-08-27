import { cn } from "@/lib/utils";

/** Placeholder block sized like the content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-border", className)} aria-hidden />;
}

/** Matches AuctionCard's footprint so the grid doesn't reflow when data lands. */
export function AuctionCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <Skeleton className="h-8 w-40" />
      <div className="flex items-center justify-between border-t border-border pt-4">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-7 w-7 rounded-full" />
      </div>
    </div>
  );
}
