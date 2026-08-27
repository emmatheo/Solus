"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Lock, Loader2 } from "lucide-react";
import {
  fetchAuctionView,
  acceptsBids,
  statusCopy,
  validateBid,
  type AuctionView,
} from "@/lib/midnight/auction-view";
import { commitBid } from "@/lib/midnight/auction";
import { randomSalt, toHex } from "@/lib/midnight/encoding";
import { computeBidCommitment, fitsUint64 } from "@/lib/midnight/bid-commitment";
import { recordLocalBid } from "@/lib/local-bids";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Well } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Address } from "@/components/ui/address";
import { DataRow } from "@/components/auction/data-row";
import { TokenAvatar } from "@/components/auction/token-avatar";
import { useWallet } from "@/components/wallet/wallet-context";
import { formatPrice, formatToken, formatDateTime, parsePriceToCents, parseWholeNumber } from "@/lib/utils";

interface Receipt {
  commitmentHex: string;
  saltHex: string;
  amount: bigint;
  maxPriceCents: bigint;
  submittedAt: string;
  /** Set when the bid landed on-chain but couldn't be saved locally. */
  storageWarning?: string;
}

export default function SubmitBidPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { wallet, openConnectModal } = useWallet();

  const [auction, setAuction] = useState<AuctionView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // No prefilled values: the previous defaults ("250000", "1.83") looked like
  // a suggested bid and would be submitted verbatim by anyone who clicked
  // straight through.
  const [amount, setAmount] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ amount?: string; price?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAuctionView(id)
      .then((view) => {
        if (!cancelled) setAuction(view);
      })
      .catch((err) => {
        // Previously this collapsed into setAuction(null), which is also the
        // loading state — a failed read left the page spinning forever.
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load auction.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit() {
    if (!wallet) {
      openConnectModal();
      return;
    }
    if (!auction) return;

    const parsedAmount = parseWholeNumber(amount, "Amount");
    const parsedPrice = parsePriceToCents(maxPrice, "Maximum price");
    const errors: { amount?: string; price?: string } = {};
    if (parsedAmount.error) errors.amount = parsedAmount.error;
    if (parsedPrice.error) errors.price = parsedPrice.error;
    if (parsedAmount.value !== undefined && !fitsUint64(parsedAmount.value)) {
      errors.amount = "Value is too large for the contract's Uint<64> field.";
    }
    if (parsedPrice.value !== undefined && !fitsUint64(parsedPrice.value)) {
      errors.price = "Value is too large for the contract's Uint<64> field.";
    }
    setFieldErrors(errors);
    if (errors.amount || errors.price) return;

    const bidAmount = parsedAmount.value!;
    const bidPrice = parsedPrice.value!;

    // The circuit asserts all of these. Checking first means a rule violation
    // costs nothing instead of a full proof + wallet round trip.
    const ruleError = validateBid(auction, bidAmount, bidPrice);
    if (ruleError) {
      setError(ruleError);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const salt = randomSalt();
      await commitBid(wallet, id, { amount: bidAmount, maxPrice: bidPrice, salt });

      // Recomputed with the same primitive and descriptor the circuit uses,
      // so this is the actual value written to bidCommitments — not the salt,
      // which is what the previous version stored under this name.
      const commitmentHex = toHex(computeBidCommitment(bidAmount, bidPrice, salt));
      const saltHex = toHex(salt);
      const submittedAt = new Date().toISOString();

      let storageWarning: string | undefined;
      try {
        recordLocalBid(wallet.unshieldedAddress, {
          auctionContractAddress: id,
          commitmentHex,
          saltHex,
          amount: bidAmount.toString(),
          maxPrice: bidPrice.toString(),
          submittedAt,
        });
      } catch (storageErr) {
        storageWarning =
          storageErr instanceof Error ? storageErr.message : "Couldn't save this bid locally.";
      }

      setReceipt({
        commitmentHex,
        saltHex,
        amount: bidAmount,
        maxPriceCents: bidPrice,
        submittedAt,
        storageWarning,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to commit bid. Check that the network and proof server are reachable."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <Alert tone="danger" title="Couldn't load this auction">
          {loadError}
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
        <Loader2 size={16} className="animate-spin" aria-hidden /> Reading auction rules…
      </div>
    );
  }

  if (receipt) {
    return (
      <div className="mx-auto max-w-md px-5 py-8 sm:py-12">
        <div className="flex flex-col items-center py-6 text-center">
          <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success">
            <Check size={28} aria-hidden />
          </span>
          <h1 className="font-display text-2xl">Bid committed</h1>
          <p className="mt-2 text-sm text-muted">
            The ledger now holds your commitment hash. It does not hold your amount or price.
          </p>
        </div>

        {receipt.storageWarning && (
          <Alert tone="warning" title="Save these terms yourself" className="mb-5">
            {receipt.storageWarning}
          </Alert>
        )}

        <Card className="mb-5 p-5">
          <p className="mb-1 text-sm font-medium">Commitment receipt</p>
          <div className="border-t border-border pt-1">
            <DataRow
              label="Commitment"
              value={<Address value={receipt.commitmentHex} lead={10} tail={8} copyable />}
            />
            <DataRow label="Auction" value={<Address value={id} lead={8} tail={6} />} />
            <DataRow label="Submitted" value={formatDateTime(receipt.submittedAt)} mono={false} />
            <DataRow
              label="Status"
              value={
                <Badge variant="active" dotted>
                  Committed
                </Badge>
              }
              mono={false}
            />
          </div>
        </Card>

        <Well className="mb-5 p-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium">
            <Lock size={12} aria-hidden /> Keep these — they are only on this device
          </p>
          <p className="mb-3 text-xs leading-relaxed text-muted">
            Your salt and terms are what let you reproduce this commitment later. Nothing on-chain
            and nobody else can recover them for you.
          </p>
          <div className="border-t border-border pt-1">
            <DataRow label="Amount" value={`${formatToken(receipt.amount)} ${auction.tokenSymbol}`} />
            <DataRow
              label="Max price"
              value={`${formatPrice(receipt.maxPriceCents)} ${auction.settlementAssetCode}`}
            />
            <DataRow
              label="Salt"
              value={<Address value={receipt.saltHex} lead={10} tail={8} copyable />}
            />
          </div>
        </Well>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" className="flex-1" onClick={() => router.push("/bids")}>
            View my bids
          </Button>
          <Button size="lg" variant="outline" className="flex-1" asChild>
            <Link href={`/auctions/${id}`}>Back to auction</Link>
          </Button>
        </div>
      </div>
    );
  }

  const status = statusCopy(auction.status);
  const canBid = acceptsBids(auction);

  return (
    <div className="mx-auto max-w-md px-5 py-6 sm:py-10">
      <div className="mb-6">
        <Link
          href={`/auctions/${id}`}
          className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft size={15} aria-hidden />
          Back to auction
        </Link>
      </div>

      <h1 className="mb-5 font-display text-2xl">Submit a private bid</h1>

      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TokenAvatar symbol={auction.tokenSymbol} />
          <div className="min-w-0">
            <p className="font-medium">{auction.tokenSymbol}</p>
            <p className="text-xs text-muted">
              <Address value={id} />
            </p>
          </div>
        </div>
        {/* This badge was hardcoded to "Active" regardless of the real state. */}
        <Badge variant={canBid ? "active" : "closed"} dotted className="shrink-0">
          {status.label}
        </Badge>
      </div>

      {!canBid && (
        <Alert tone="warning" title="This auction isn't accepting bids" className="mb-5">
          {status.detail} A bid submitted now would be rejected by the circuit.
        </Alert>
      )}

      {error && (
        <Alert tone="danger" className="mb-5">
          {error}
        </Alert>
      )}

      <fieldset disabled={!canBid || submitting} className="flex flex-col gap-5">
        <Field
          label="Amount"
          suffix={auction.tokenSymbol}
          error={fieldErrors.amount}
          hint={`Between ${formatToken(auction.minimumBidSize)} and ${formatToken(
            auction.maxAllocationPerBidder
          )} ${auction.tokenSymbol}.`}
          inputProps={{
            inputMode: "numeric",
            placeholder: "0",
            value: amount,
            onChange: (e) => setAmount(e.target.value),
          }}
        />

        <Field
          label="Maximum price"
          suffix={auction.settlementAssetCode}
          error={fieldErrors.price}
          hint={`Per ${auction.tokenSymbol}. Reserve price is ${formatPrice(auction.minimumBid)} ${
            auction.settlementAssetCode
          }.`}
          inputProps={{
            inputMode: "decimal",
            placeholder: "0.00",
            value: maxPrice,
            onChange: (e) => setMaxPrice(e.target.value),
          }}
        />
      </fieldset>

      <div className="mt-5">
        <p className="mb-1.5 text-sm font-medium">From wallet</p>
        <div className="flex items-center justify-between rounded-lg border border-border-strong px-3.5 py-3 text-sm">
          {wallet ? (
            <Address value={wallet.unshieldedAddress} className="text-xs" />
          ) : (
            <button
              type="button"
              onClick={openConnectModal}
              className="cursor-pointer text-sm text-accent hover:underline"
            >
              Connect a wallet to continue
            </button>
          )}
        </div>
      </div>

      <Alert tone="info" className="my-6">
        Your amount and price are read by the circuit as local witnesses, checked against this
        auction&apos;s public rules, and reduced to a single commitment hash before anything is
        sent. The values themselves never leave this device.
      </Alert>

      <Button
        size="lg"
        className="w-full"
        onClick={handleSubmit}
        loading={submitting}
        disabled={!canBid}
      >
        {submitting ? "Proving and committing…" : "Commit bid"}
      </Button>
    </div>
  );
}
