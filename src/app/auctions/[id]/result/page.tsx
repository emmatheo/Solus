"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import {
  fetchAuctionView,
  statusCopy,
  endDate,
  type AuctionView,
} from "@/lib/midnight/auction-view";
import { getLocalBids, type LocalBidRecord } from "@/lib/local-bids";
import { useWallet } from "@/components/wallet/wallet-context";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { CopyButton } from "@/components/ui/copy-button";
import { DataRow } from "@/components/auction/data-row";
import { formatPrice, formatToken, formatDateTime, percentOf } from "@/lib/utils";

export default function AuctionResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { wallet } = useWallet();
  const [auction, setAuction] = useState<AuctionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [myBids, setMyBids] = useState<LocalBidRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchAuctionView(id)
      .then((view) => !cancelled && setAuction(view))
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load auction.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // localStorage was previously read during render, which makes the render
  // impure and desynchronises server and client output.
  useEffect(() => {
    if (!wallet) {
      setMyBids([]);
      return;
    }
    setMyBids(
      getLocalBids(wallet.unshieldedAddress).filter((b) => b.auctionContractAddress === id)
    );
  }, [wallet, id]);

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

  // The page used to render "Auction Settled ✓" unconditionally, including
  // for auctions that were still open — the status field was never checked.
  if (auction.status !== "settled") {
    const status = statusCopy(auction.status);
    return (
      <div className="mx-auto max-w-md px-5 py-16">
        <Alert tone="info" title={`No result yet — ${status.label.toLowerCase()}`}>
          {status.detail} The clearing price and total allocated are written to the ledger only
          when <code className="font-mono text-xs">settle()</code> is called.
        </Alert>
        <Button className="mt-6 w-full" asChild>
          <Link href={`/auctions/${id}`}>Back to auction</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href={`/auctions/${id}`}
          className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft size={15} aria-hidden />
          Back to auction
        </Link>
        <CopyButton
          value={typeof window === "undefined" ? id : window.location.href}
          label="Copy link to this result"
        />
      </div>

      <div className="mb-6 flex items-center gap-2">
        <CheckCircle2 size={18} className="text-success" aria-hidden />
        <h1 className="font-display text-2xl">Auction settled</h1>
      </div>

      <Card className="mb-6 grid grid-cols-1 divide-y divide-border overflow-hidden p-0 sm:grid-cols-2 sm:divide-x">
        <div className="p-5">
          <p className="text-xs text-muted-2">Clearing price</p>
          <p className="mt-1 font-display text-2xl">
            {auction.clearingPrice > 0n ? formatPrice(auction.clearingPrice) : "—"}{" "}
            <span className="text-sm text-muted">{auction.settlementAssetCode}</span>
          </p>
          <p className="mt-1 text-xs text-muted">per {auction.tokenSymbol}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-muted-2">Total allocated</p>
          <p className="mt-1 font-display text-2xl">
            {formatToken(auction.totalAllocated)}{" "}
            <span className="text-sm text-muted">{auction.tokenSymbol}</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {percentOf(auction.totalAllocated, auction.allocation).toFixed(1)}% of{" "}
            {formatToken(auction.allocation)} offered
          </p>
        </div>
        <div className="border-t border-border p-5 sm:col-span-2">
          <div className="border-t-0">
            <DataRow label="Sealed commitments" value={auction.bidCount.toString()} />
            <DataRow label="Bidding ended" value={formatDateTime(endDate(auction))} mono={false} />
          </div>
        </div>
      </Card>

      {wallet && myBids.length > 0 && (
        <Card className="mb-6 p-5">
          <h2 className="mb-1 font-medium">Your bids on this auction</h2>
          <p className="mb-4 text-sm text-muted">
            {/* Previously only the first matching bid was considered, and a
                clearing bid was reported as receiving its full requested
                amount — which the contract does not publish. */}
            The contract publishes the clearing price and the total allocated, but no per-bidder
            allocation. Whether a bid cleared is checkable; the exact fill is not on-chain.
          </p>
          <div className="border-t border-border pt-1">
            {myBids.map((bid) => {
              const maxPriceCents = BigInt(bid.maxPrice);
              const cleared = auction.clearingPrice > 0n && auction.clearingPrice <= maxPriceCents;
              return (
                <DataRow
                  key={bid.commitmentHex}
                  label={`${formatToken(BigInt(bid.amount))} ${auction.tokenSymbol} at up to ${formatPrice(
                    maxPriceCents
                  )}`}
                  value={
                    <span className={cleared ? "text-success" : "text-muted"}>
                      {cleared ? "Cleared" : "Not filled"}
                    </span>
                  }
                  mono={false}
                />
              );
            })}
          </div>
        </Card>
      )}

      {wallet && myBids.length === 0 && (
        <Alert tone="info" className="mb-6">
          No bids from this wallet are recorded on this device for this auction. Bid terms are
          stored only where they were submitted.
        </Alert>
      )}

      <Button size="lg" className="w-full" asChild>
        <Link href={`/auctions/${id}/verify`}>Verify this outcome</Link>
      </Button>
    </div>
  );
}
