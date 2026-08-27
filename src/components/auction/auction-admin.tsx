"use client";

import { useState } from "react";
import { LockOpen, Gavel, Scale, ShieldAlert } from "lucide-react";
import { closeAuction, openAuction, settle } from "@/lib/midnight/auction";
import { type AuctionView, isOverdueForClose } from "@/lib/midnight/auction-view";
import { useWallet } from "@/components/wallet/wallet-context";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { formatToken, parsePriceToCents, parseWholeNumber } from "@/lib/utils";
import { fitsUint64 } from "@/lib/midnight/bid-commitment";

/**
 * Drives the auction through its remaining lifecycle calls.
 *
 * openAuction / closeAuction / settle exist in the contract and in
 * lib/midnight/auction.ts, but nothing in the UI called them — so a deployed
 * auction was stuck in CREATED forever, and `commitBid` (which asserts
 * `status == ACTIVE`) could never succeed. This is the missing half of the
 * flow.
 */
export function AuctionAdmin({
  auction,
  onChanged,
}: {
  auction: AuctionView;
  onChanged: () => void;
}) {
  const { wallet, openConnectModal } = useWallet();
  const [busy, setBusy] = useState<null | "open" | "close" | "settle">(null);
  const [error, setError] = useState<string | null>(null);
  const [clearingPrice, setClearingPrice] = useState("");
  const [totalAllocated, setTotalAllocated] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ price?: string; total?: string }>({});

  if (auction.status === "settled") return null;

  async function run(kind: "open" | "close" | "settle", action: () => Promise<unknown>) {
    if (!wallet) {
      openConnectModal();
      return;
    }
    setBusy(kind);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The transaction failed. Check that the network and proof server are reachable."
      );
    } finally {
      setBusy(null);
    }
  }

  function onSettle() {
    const price = parsePriceToCents(clearingPrice, "Clearing price");
    const total = parseWholeNumber(totalAllocated, "Total allocated");
    const errors: { price?: string; total?: string } = {};
    if (price.error) errors.price = price.error;
    if (total.error) errors.total = total.error;

    // settle() asserts totalAllocated_ <= allocation on-chain. Checking here
    // turns a failed proof into an instant, specific message.
    if (total.value !== undefined && total.value > auction.allocation) {
      errors.total = `Cannot exceed the locked allocation of ${formatToken(auction.allocation)} ${
        auction.tokenSymbol
      }.`;
    }
    if (price.value !== undefined && !fitsUint64(price.value)) {
      errors.price = "Value is too large for the contract's Uint<64> field.";
    }

    setFieldErrors(errors);
    if (errors.price || errors.total) return;

    void run("settle", () =>
      settle(wallet!, auction.contractAddress, price.value!, total.value!)
    );
  }

  return (
    <Card className="mb-6 p-5">
      <div className="mb-1 flex items-center gap-2">
        <Scale size={16} className="text-muted" aria-hidden />
        <h2 className="font-medium">Operator actions</h2>
      </div>
      <p className="mb-4 text-sm text-muted">
        Move this auction through its lifecycle.
      </p>

      {/*
        auction.compact puts no access control on openAuction, closeAuction or
        settle — there is no owner field and no assertion about the caller. It
        would be dishonest to present this panel as if it were restricted.
      */}
      <Alert tone="warning" className="mb-4" title="No on-chain access control">
        The contract does not restrict who may call these. Any connected wallet can open, close
        or settle this auction, and <code className="font-mono text-xs">settle()</code> accepts
        whatever clearing price its caller supplies. An owner check belongs in the contract
        before this is used for anything real.
      </Alert>

      {error && (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {auction.status === "created" && (
        <>
          <p className="mb-3 text-sm text-muted">
            Bidding is not open yet. Until <code className="font-mono text-xs">openAuction()</code>{" "}
            is called, every <code className="font-mono text-xs">commitBid()</code> will be
            rejected by the circuit.
          </p>
          <Button
            className="w-full"
            loading={busy === "open"}
            onClick={() => void run("open", () => openAuction(wallet!, auction.contractAddress))}
          >
            {busy !== "open" && <LockOpen size={16} aria-hidden />}
            Open bidding
          </Button>
        </>
      )}

      {auction.status === "active" && (
        <>
          <p className="mb-3 text-sm text-muted">
            {isOverdueForClose(auction)
              ? "The scheduled bidding window has elapsed. Nothing on-chain enforces endTime — the auction keeps accepting bids until it is closed."
              : "Closing stops further commitments. This cannot be undone."}
          </p>
          <Button
            variant={isOverdueForClose(auction) ? "primary" : "outline"}
            className="w-full"
            loading={busy === "close"}
            onClick={() => void run("close", () => closeAuction(wallet!, auction.contractAddress))}
          >
            {busy !== "close" && <Gavel size={16} aria-hidden />}
            Close bidding
          </Button>
        </>
      )}

      {auction.status === "closed" && (
        <>
          <p className="mb-4 text-sm text-muted">
            Publish the uniform clearing price and the total allocated. Both are computed off-chain
            from the revealed winning bids and written to the ledger as public state.
          </p>
          <div className="flex flex-col gap-4">
            <Field
              label="Clearing price"
              suffix={auction.settlementAssetCode}
              error={fieldErrors.price}
              hint={`Stored on-chain as integer ${auction.settlementAssetCode} cents.`}
              inputProps={{
                inputMode: "decimal",
                placeholder: "0.00",
                value: clearingPrice,
                onChange: (e) => setClearingPrice(e.target.value),
              }}
            />
            <Field
              label="Total allocated"
              suffix={auction.tokenSymbol}
              error={fieldErrors.total}
              hint={`Locked allocation: ${formatToken(auction.allocation)} ${auction.tokenSymbol}.`}
              inputProps={{
                inputMode: "numeric",
                placeholder: "0",
                value: totalAllocated,
                onChange: (e) => setTotalAllocated(e.target.value),
              }}
            />
            <Button className="w-full" loading={busy === "settle"} onClick={onSettle}>
              {busy !== "settle" && <ShieldAlert size={16} aria-hidden />}
              Publish settlement
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
