"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { fetchAuctionView, type AuctionView } from "@/lib/midnight/auction-view";
import { isCommitmentRecorded } from "@/lib/midnight/auction";
import { fromHex, isHex, BYTES32_LENGTH } from "@/lib/midnight/encoding";
import {
  VerificationPanel,
  type RealVerificationStep,
} from "@/components/auction/proof-status";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Address } from "@/components/ui/address";
import { formatPrice, formatToken } from "@/lib/utils";

export default function VerifyAuctionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [auction, setAuction] = useState<AuctionView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [commitment, setCommitment] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<{ value: string; found: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAuctionView(id)
      .then((view) => !cancelled && setAuction(view))
      .catch((err) => {
        // This previously swallowed the error into setAuction(null), which is
        // indistinguishable from "still loading" — the page span forever.
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to read contract state.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function checkCommitment() {
    const trimmed = commitment.trim();
    setCheckResult(null);
    if (!isHex(trimmed)) {
      setCheckError("Enter a hex-encoded commitment hash.");
      return;
    }
    const bytes = fromHex(trimmed);
    if (bytes.length !== BYTES32_LENGTH) {
      setCheckError(`A commitment is ${BYTES32_LENGTH} bytes; this is ${bytes.length}.`);
      return;
    }
    setCheckError(null);
    setChecking(true);
    try {
      setCheckResult({ value: trimmed, found: await isCommitmentRecorded(id, bytes) });
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : "Couldn't read contract state.");
    } finally {
      setChecking(false);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <Alert tone="danger" title="Couldn't read this contract">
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

  const settled = auction.status === "settled";

  /*
   * Each check names the ledger field it reads. The first entry used to be
   * hardcoded `passed: true` — it asserted nothing. Checks that cannot apply
   * yet are "pending" rather than failing, so an auction that is simply
   * still open no longer renders as a wall of warnings.
   */
  const steps: RealVerificationStep[] = [
    {
      id: "rules",
      label: "Auction rules are fixed in public ledger state",
      state: auction.allocation > 0n ? "pass" : "fail",
      detail: `allocation = ${formatToken(auction.allocation)} ${auction.tokenSymbol}, minimumBid = ${formatPrice(
        auction.minimumBid
      )} ${auction.settlementAssetCode}`,
    },
    {
      id: "commitments",
      label: "Sealed bid commitments recorded on-chain",
      state: auction.bidCount > 0n ? "pass" : "pending",
      detail: `bidCount = ${auction.bidCount.toString()}`,
    },
    {
      id: "closed",
      label: "Bidding was closed before settlement",
      state:
        auction.status === "settled" || auction.status === "closed"
          ? "pass"
          : "pending",
      detail: `status = ${auction.status}`,
    },
    {
      id: "allocation",
      label: "Total allocated does not exceed the locked allocation",
      state: !settled
        ? "pending"
        : auction.totalAllocated <= auction.allocation
          ? "pass"
          : "fail",
      detail: settled
        ? `totalAllocated = ${formatToken(auction.totalAllocated)} ≤ allocation = ${formatToken(
            auction.allocation
          )}`
        : "Evaluated once the auction settles",
    },
    {
      id: "settled",
      label: "Clearing price published on-chain",
      state: !settled ? "pending" : auction.clearingPrice > 0n ? "pass" : "fail",
      detail: settled
        ? `clearingPrice = ${formatPrice(auction.clearingPrice)} ${auction.settlementAssetCode}`
        : "Evaluated once the auction settles",
    },
  ];

  return (
    <div className="mx-auto max-w-2xl px-5 py-6 sm:py-10">
      <div className="mb-6">
        <Link
          href={`/auctions/${id}`}
          className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft size={15} aria-hidden />
          Back to auction
        </Link>
      </div>

      <h1 className="mb-1 font-display text-2xl">Verify auction outcome</h1>
      <p className="mb-6 text-xs text-muted">
        <Address value={auction.contractAddress} lead={12} tail={10} copyable />
      </p>

      <VerificationPanel steps={steps} />

      <Card className="mt-6 p-5">
        <h2 className="mb-1 font-medium">Check a commitment</h2>
        <p className="mb-4 text-sm text-muted">
          Reads the contract&apos;s <code className="font-mono text-xs">bidCommitments</code> map
          directly. It confirms a commitment was recorded without revealing anything about the bid
          behind it — and without needing a wallet.
        </p>
        <Field
          label="Commitment hash"
          error={checkError}
          hint="64 hex characters. Your own commitments are on the My Bids page."
          inputProps={{
            placeholder: "0x…",
            value: commitment,
            spellCheck: false,
            autoComplete: "off",
            onChange: (e) => setCommitment(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter") void checkCommitment();
            },
          }}
        />
        <Button className="mt-4 w-full" onClick={() => void checkCommitment()} loading={checking}>
          {!checking && <Search size={16} aria-hidden />}
          Check the ledger
        </Button>

        {checkResult && (
          <Alert tone={checkResult.found ? "success" : "warning"} className="mt-4">
            {checkResult.found
              ? "This commitment is recorded in the auction's ledger."
              : "This commitment is not in the auction's ledger. Check that it belongs to this auction and was fully confirmed."}
          </Alert>
        )}
      </Card>

      <Alert tone="info" className="mt-6" title="What this checks — and what it doesn't">
        These read the auction contract&apos;s real public ledger state. They do{" "}
        <strong>not</strong> include a proof that the published clearing price is the correct
        output of the uniform-price rule applied to every committed bid —{" "}
        <code className="font-mono text-xs">settle()</code> trusts its caller for that, and the
        contract has no access control on who may call it. Both limits are stated in{" "}
        <code className="font-mono text-xs">contracts/README.md</code>.
      </Alert>
    </div>
  );
}
