import { truncateMiddle } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { cn } from "@/lib/utils";

/**
 * Contract and wallet addresses were truncated inline with a different
 * slice() at nearly every call site — `slice(0,10)` here, `slice(0,8)` with
 * a tail there, and several that dropped the tail entirely, which makes two
 * different auctions look identical when their addresses share a prefix.
 * One component, always keeping both ends, with the full value available to
 * copy and to assistive tech.
 */
export function Address({
  value,
  lead = 8,
  tail = 6,
  copyable = false,
  className,
}: {
  value: string;
  lead?: number;
  tail?: number;
  copyable?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="font-mono" title={value}>
        {truncateMiddle(value, lead, tail)}
      </span>
      <span className="sr-only">{value}</span>
      {copyable && <CopyButton value={value} label="Copy address" className="h-6 w-6" />}
    </span>
  );
}
