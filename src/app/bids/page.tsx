"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Inbox, Wallet } from "lucide-react";
import { getLocalBids, type LocalBidRecord } from "@/lib/local-bids";
import { fetchAuctionView, type AuctionView } from "@/lib/midnight/auction-view";
import { BidCard } from "@/components/auction/bid-card";
import { EmptyState } from "@/components/auction/empty-state";
import { Alert } from "@/components/ui/alert";
import { useWallet } from "@/components/wallet/wallet-context";
import { Button } from "@/components/ui/button";

export default function MyBidsPage() {
  const { wallet, openConnectModal } = useWallet();
  const [bids, setBids] = useState<LocalBidRecord[]>([]);
  const [auctions, setAuctions] = useState<Record<string, AuctionView | null>>({});

  useEffect(() => {
    // Disconnecting used to leave the previous wallet's bids on screen,
    // and connecting a second wallet showed the first one's history.
    if (!wallet) {
      setBids([]);
      setAuctions({});
      return;
    }

    let cancelled = false;
    const local = getLocalBids(wallet.unshieldedAddress);
    // Newest first.
    local.sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
    setBids(local);
    setAuctions({});

    const uniqueAddresses = Array.from(new Set(local.map((b) => b.auctionContractAddress)));
    uniqueAddresses.forEach((address) => {
      fetchAuctionView(address)
        .then((view) => {
          if (!cancelled) setAuctions((prev) => ({ ...prev, [address]: view }));
        })
        .catch(() => {
          if (!cancelled) setAuctions((prev) => ({ ...prev, [address]: null }));
        });
    });

    return () => {
      cancelled = true;
    };
  }, [wallet]);

  const unreadable = bids.filter(
    (b) => b.auctionContractAddress in auctions && auctions[b.auctionContractAddress] === null
  ).length;

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
      <h1 className="mb-2 font-display text-3xl">My bids</h1>
      <p className="mb-6 text-sm text-muted">
        Bid terms live only on the device that submitted them — the contract never records them.
      </p>

      {!wallet ? (
        <EmptyState
          icon={Wallet}
          title="Connect your wallet"
          description="Your bids are stored per wallet address, on this device."
          action={
            <Button className="mt-2" onClick={openConnectModal}>
              Connect wallet
            </Button>
          }
        />
      ) : bids.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No bids from this device"
          description="Bids you commit from this browser and wallet appear here. Bids made elsewhere will not."
          action={
            <Button className="mt-2" asChild>
              <Link href="/auctions">Browse auctions</Link>
            </Button>
          }
        />
      ) : (
        <>
          {unreadable > 0 && (
            <Alert tone="warning" className="mb-4">
              {unreadable} of these auctions could not be read from the network, so their current
              status and result are unavailable. Your stored bid terms are unaffected.
            </Alert>
          )}
          <div className="flex flex-col gap-4">
            {bids.map((bid) => (
              <BidCard
                key={bid.commitmentHex}
                bid={bid}
                auction={auctions[bid.auctionContractAddress] ?? null}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
