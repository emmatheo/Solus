"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import {
  fetchAuctionView,
  acceptsBids,
  endDate,
  startDate,
  statusCopy,
  isOverdueForClose,
  type AuctionView,
} from "@/lib/midnight/auction-view";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "@/components/auction/countdown";
import { DataRow } from "@/components/auction/data-row";
import { SealedBidActivity } from "@/components/auction/bid-activity-viz";
import { AuctionAdmin } from "@/components/auction/auction-admin";
import { TokenAvatar } from "@/components/auction/token-avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Address } from "@/components/ui/address";
import { CopyButton } from "@/components/ui/copy-button";
import { formatPrice, formatToken, formatDateTime, percentOf } from "@/lib/utils";

const statusVariant = {
  created: "upcoming",
  active: "active",
  closed: "closed",
  settled: "settled",
} as const;

export default function AuctionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [auction, setAuction] = useState<AuctionView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setAuction(await fetchAuctionView(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load auction.");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <Alert tone="danger" title="Couldn't load this auction">
          {error}
        </Alert>
        <Link href="/auctions" className="mt-5 inline-block text-sm text-accent hover:underline">
          Back to auctions
        </Link>
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Reading contract state…
      </div>
    );
  }

  const status = statusCopy(auction.status);
  const settled = auction.status === "settled";
  const canBid = acceptsBids(auction);
  const overdue = isOverdueForClose(auction);

  return (
    <div className="mx-auto max-w-3xl px-5 py-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href="/auctions"
          className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft size={15} aria-hidden />
          All auctions
        </Link>
        <CopyButton
          value={typeof window === "undefined" ? auction.contractAddress : window.location.href}
          label="Copy link to this auction"
        />
      </div>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <TokenAvatar symbol={auction.tokenSymbol} size="lg" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl">{auction.tokenSymbol || "Unnamed token"}</h1>
            <p className="text-xs text-muted">
              <Address value={auction.contractAddress} lead={10} tail={8} copyable />
            </p>
          </div>
        </div>
        <Badge variant={statusVariant[auction.status]} dotted className="shrink-0">
          {status.label}
        </Badge>
      </div>

      <Alert tone={overdue ? "warning" : "info"} className="mb-6">
        {overdue
          ? "The scheduled bidding window has elapsed, but the auction is still accepting bids — endTime is descriptive metadata and nothing on-chain enforces it. Bidding stops only when closeAuction() is called."
          : status.detail}
      </Alert>

      <Card className="mb-6 p-5">
        <p className="font-display text-3xl">
          {formatToken(auction.allocation)}{" "}
          <span className="text-xl text-muted">{auction.tokenSymbol}</span>
        </p>
        <p className="mt-1 text-sm text-muted">Allocation offered</p>

        <div className="mt-5 border-t border-border pt-1">
          <DataRow
            label={settled ? "Bidding ended" : overdue ? "Window elapsed" : "Bidding ends"}
            value={
              settled || overdue ? (
                formatDateTime(endDate(auction))
              ) : (
                <Countdown target={endDate(auction).toISOString()} />
              )
            }
            mono={settled || overdue ? false : true}
          />
          {auction.status === "created" && (
            <DataRow label="Scheduled start" value={formatDateTime(startDate(auction))} mono={false} />
          )}
          <DataRow label="Settlement asset" value={auction.settlementAssetCode} />
          <DataRow label="Mechanism" value="Uniform-price sealed bid" mono={false} />
          <DataRow
            label="Reserve price"
            value={`${formatPrice(auction.minimumBid)} ${auction.settlementAssetCode}`}
          />
          <DataRow
            label="Minimum bid size"
            value={`${formatToken(auction.minimumBidSize)} ${auction.tokenSymbol}`}
          />
          <DataRow
            label="Max per bidder"
            value={`${formatToken(auction.maxAllocationPerBidder)} ${auction.tokenSymbol}`}
          />
        </div>
      </Card>

      {settled ? (
        <Card className="mb-6 p-5">
          <h2 className="mb-4 font-medium">Settlement</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-2">Clearing price</p>
              <p className="mt-1 font-display text-2xl">
                {auction.clearingPrice > 0n ? formatPrice(auction.clearingPrice) : "—"}{" "}
                <span className="text-sm text-muted">{auction.settlementAssetCode}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-2">Total allocated</p>
              <p className="mt-1 font-display text-2xl">
                {formatToken(auction.totalAllocated)}{" "}
                <span className="text-sm text-muted">{auction.tokenSymbol}</span>
              </p>
              <p className="mt-1 font-mono text-xs text-muted">
                {percentOf(auction.totalAllocated, auction.allocation).toFixed(1)}% of allocation
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Button className="flex-1" asChild>
              <Link href={`/auctions/${auction.contractAddress}/result`}>View result</Link>
            </Button>
            <Button variant="outline" className="flex-1" asChild>
              <Link href={`/auctions/${auction.contractAddress}/verify`}>Verify outcome</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="mb-6 p-5">
          <h2 className="mb-1 font-medium">Bid activity</h2>
          <p className="mb-4 text-sm text-muted">
            The number of commitments is public. Their contents are not.
          </p>
          <SealedBidActivity bidCount={auction.bidCount} />
        </Card>
      )}

      <AuctionAdmin auction={auction} onChanged={() => void load()} />

      {/* The bid button used to render for every status. commitBid asserts
          status == ACTIVE, so on a created/closed auction it sent the user
          through wallet approval and proof generation only to be rejected. */}
      {canBid ? (
        <Button size="lg" className="w-full" asChild>
          <Link href={`/auctions/${auction.contractAddress}/bid`}>Submit a private bid</Link>
        </Button>
      ) : (
        !settled && (
          <Button size="lg" className="w-full" disabled>
            {auction.status === "created" ? "Bidding not open yet" : "Bidding closed"}
          </Button>
        )
      )}
    </div>
  );
}
