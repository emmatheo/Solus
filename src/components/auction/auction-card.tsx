import Link from "next/link";
import { Users } from "lucide-react";
import {
  endDate,
  startDate,
  statusCopy,
  isOverdueForClose,
  type AuctionView,
} from "@/lib/midnight/auction-view";
import { TokenAvatar } from "./token-avatar";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "./countdown";
import { PrivacyIndicator } from "./privacy-indicator";
import { formatPrice, formatToken, truncateMiddle } from "@/lib/utils";

const statusVariant: Record<AuctionView["status"], "active" | "upcoming" | "closed" | "settled"> = {
  created: "upcoming",
  active: "active",
  closed: "closed",
  settled: "settled",
};

export function AuctionCard({ auction }: { auction: AuctionView }) {
  const status = statusCopy(auction.status);
  const overdue = isOverdueForClose(auction);

  return (
    <Link
      href={`/auctions/${auction.contractAddress}`}
      className="group flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-colors hover:border-accent"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TokenAvatar symbol={auction.tokenSymbol} />
          <div className="min-w-0">
            <p className="truncate font-mono text-sm font-medium">
              {auction.tokenSymbol || "—"}
            </p>
            <p className="truncate font-mono text-xs text-muted">
              {truncateMiddle(auction.contractAddress)}
            </p>
          </div>
        </div>
        <Badge variant={statusVariant[auction.status]} dotted className="shrink-0">
          {status.label}
        </Badge>
      </div>

      <div>
        <p className="font-display text-2xl">
          {formatToken(auction.allocation)}{" "}
          <span className="text-lg text-muted">{auction.tokenSymbol}</span>
        </p>
        <p className="mt-0.5 text-xs text-muted">Allocation offered</p>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
        <div className="min-w-0">
          {auction.status === "active" && (
            <>
              <p className="text-muted-2">{overdue ? "Window elapsed" : "Ends in"}</p>
              <Countdown
                target={endDate(auction).toISOString()}
                elapsedLabel="Awaiting close"
                className="text-sm text-foreground"
              />
            </>
          )}
          {auction.status === "created" && (
            <>
              <p className="text-muted-2">Opens</p>
              <Countdown
                target={startDate(auction).toISOString()}
                elapsedLabel="Not opened"
                className="text-sm text-foreground"
              />
            </>
          )}
          {auction.status === "closed" && (
            <>
              <p className="text-muted-2">Bidding</p>
              <p className="text-sm">Closed</p>
            </>
          )}
          {auction.status === "settled" && (
            <>
              <p className="text-muted-2">Clearing price</p>
              <p className="font-mono text-sm">
                {/* Held on-chain as integer cents. This previously formatted
                    the raw value as currency, showing 1.83 as $183. */}
                {auction.clearingPrice > 0n
                  ? `${formatPrice(auction.clearingPrice)} ${auction.settlementAssetCode}`
                  : "—"}
              </p>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {auction.bidCount > 0n && (
            <span className="flex items-center gap-1.5 text-muted">
              <Users size={13} aria-hidden />
              <span className="font-mono">{auction.bidCount.toString()}</span>
              <span className="sr-only">sealed bids</span>
            </span>
          )}
          <PrivacyIndicator />
        </div>
      </div>
    </Link>
  );
}
