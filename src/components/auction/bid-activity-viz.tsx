import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A sealed auction's bid *values* are not knowable off-chain — that is the
 * contract's whole purpose. So this draws the one quantity that genuinely is
 * public (`bidCount`) as a row of uniform, hatched slots: one slot per
 * commitment actually recorded on the ledger, each deliberately opaque.
 *
 * It replaces a bar chart driven by a hardcoded array of heights, which
 * rendered as if it were showing real bid distribution.
 */
export function SealedBidActivity({
  bidCount,
  capacity = 24,
  className,
}: {
  bidCount: bigint;
  /** Slots drawn before the row switches to a count-only summary. */
  capacity?: number;
  className?: string;
}) {
  const count = bidCount > BigInt(capacity) ? capacity : Number(bidCount);
  const overflow = bidCount > BigInt(capacity);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end gap-1.5" style={{ minHeight: 40 }}>
        {count === 0 ? (
          <p className="text-sm text-muted-2">No commitments recorded yet.</p>
        ) : (
          Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="h-10 w-3 overflow-hidden rounded-[3px] bg-accent-soft"
            >
              <span className="hatch block h-full w-full opacity-40" />
            </span>
          ))
        )}
        {overflow && (
          <span className="self-center pl-1 font-mono text-xs text-muted">
            +{(bidCount - BigInt(capacity)).toString()}
          </span>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Lock size={12} aria-hidden />
        {bidCount.toString()} sealed commitment{bidCount === 1n ? "" : "s"} on-chain — values hidden
      </p>
    </div>
  );
}
