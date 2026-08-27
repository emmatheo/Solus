"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import type { LocalBidRecord } from "@/lib/local-bids";
import type { AuctionView } from "@/lib/midnight/auction-view";
import { statusCopy } from "@/lib/midnight/auction-view";
import { Badge } from "@/components/ui/badge";
import { Well } from "@/components/ui/card";
import { Address } from "@/components/ui/address";
import { DataRow } from "./data-row";
import { formatPrice, formatToken, formatDateTime } from "@/lib/utils";

export function BidCard({ bid, auction }: { bid: LocalBidRecord; auction: AuctionView | null }) {
  const [revealed, setRevealed] = useState(false);
  const amount = BigInt(bid.amount);
  const maxPriceCents = BigInt(bid.maxPrice);

  const settled = auction?.status === "settled";
  const cleared = settled && auction.clearingPrice > 0n && auction.clearingPrice <= maxPriceCents;

  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-sm font-medium">{auction?.tokenSymbol ?? "Unknown auction"}</p>
          <p className="truncate text-xs text-muted">
            <Address value={bid.auctionContractAddress} />
          </p>
        </div>
        <Badge
          variant={settled ? (cleared ? "won" : "settled") : "active"}
          dotted
          className="shrink-0"
        >
          {settled ? (cleared ? "Cleared" : "Not filled") : "Committed"}
        </Badge>
      </div>

      <div className="border-t border-border pt-1">
        <DataRow label="Submitted" value={formatDateTime(bid.submittedAt)} mono={false} />
        {auction && !settled && (
          <DataRow label="Auction status" value={statusCopy(auction.status).label} mono={false} />
        )}
        {settled && (
          <DataRow
            label="Clearing price"
            value={
              auction.clearingPrice > 0n
                ? `${formatPrice(auction.clearingPrice)} ${auction.settlementAssetCode}`
                : "—"
            }
          />
        )}
      </div>

      {settled && (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          {cleared ? (
            <>
              Your maximum price met the clearing price, so this bid cleared. The contract
              publishes only the clearing price and the total allocated — it does not record a
              per-bidder allocation, so your exact fill comes from the operator&apos;s settlement,
              not from on-chain state.
            </>
          ) : (
            <>Your maximum price was below the clearing price, so this bid was not filled.</>
          )}
        </p>
      )}

      <div className="mt-4">
        {revealed ? (
          <Well className="p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Lock size={11} aria-hidden /> Visible only to you, on this device
              </p>
              <button
                type="button"
                onClick={() => setRevealed(false)}
                className="flex cursor-pointer items-center gap-1 text-xs text-accent hover:underline"
              >
                <EyeOff size={12} aria-hidden /> Hide
              </button>
            </div>
            <DataRow label="Amount" value={`${formatToken(amount)} ${auction?.tokenSymbol ?? ""}`} />
            <DataRow
              label="Max price"
              value={`${formatPrice(maxPriceCents)} ${auction?.settlementAssetCode ?? ""}`}
            />
            <DataRow
              label="Commitment"
              value={<Address value={bid.commitmentHex} lead={10} tail={8} copyable />}
            />
          </Well>
        ) : (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-strong py-2.5 text-sm text-foreground transition-colors hover:border-accent hover:text-accent"
          >
            <Eye size={14} aria-hidden />
            Reveal bid terms
          </button>
        )}
      </div>
    </div>
  );
}
