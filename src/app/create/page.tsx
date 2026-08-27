"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Stepper } from "@/components/auction/stepper";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Address } from "@/components/ui/address";
import { DataRow } from "@/components/auction/data-row";
import { deployAuction, openAuction } from "@/lib/midnight/auction";
import { registerAuction } from "@/lib/midnight/registry";
import { encodeSymbol, contractAddressToBytes32 } from "@/lib/midnight/encoding";
import { fitsUint64 } from "@/lib/midnight/bid-commitment";
import { useWallet } from "@/components/wallet/wallet-context";
import {
  cn,
  formatPrice,
  formatToken,
  parsePriceToCents,
  parseWholeNumber,
} from "@/lib/utils";

const steps = ["Token", "Allocation", "Mechanism", "Duration", "Rules", "Review"];

/** Each stage is a separate on-chain call that can fail on its own. */
type Stage = "deploying" | "registering" | "opening" | "done";

const stageLabel: Record<Stage, string> = {
  deploying: "Deploying auction contract…",
  registering: "Registering in the discovery registry…",
  opening: "Opening bidding…",
  done: "Done",
};

interface FormState {
  tokenSymbol: string;
  allocation: string;
  settlementAsset: "USDC" | "USDT";
  durationHours: string;
  minimumBid: string;
  minimumBidSize: string;
  maxAllocationPerBidder: string;
}

export default function CreateAuctionPage() {
  const { wallet, openConnectModal } = useWallet();
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deployedAddress, setDeployedAddress] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  // No sample values. The previous defaults deployed a "NOVA" auction for
  // 1,000,000 tokens if the user simply clicked through.
  const [form, setForm] = useState<FormState>({
    tokenSymbol: "",
    allocation: "",
    settlementAsset: "USDC",
    durationHours: "",
    minimumBid: "",
    minimumBidSize: "",
    maxAllocationPerBidder: "",
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const parsed = useMemo(() => {
    const allocation = parseWholeNumber(form.allocation, "Allocation");
    const durationHours = parseWholeNumber(form.durationHours, "Duration");
    const minimumBid = parsePriceToCents(form.minimumBid, "Minimum bid");
    const minimumBidSize = parseWholeNumber(form.minimumBidSize, "Minimum bid size");
    const maxPerBidder = parseWholeNumber(form.maxAllocationPerBidder, "Max allocation per bidder");
    return { allocation, durationHours, minimumBid, minimumBidSize, maxPerBidder };
  }, [form]);

  /**
   * Per-step validation. Without it, "Continue" advanced unconditionally and
   * an empty token symbol was encoded as 32 zero bytes and written on-chain
   * as the auction's permanent, unnameable identity.
   */
  const stepErrors = useMemo((): Record<string, string | undefined> => {
    const e: Record<string, string | undefined> = {};
    if (step === 0) {
      const symbol = form.tokenSymbol.trim();
      if (!symbol) e.tokenSymbol = "A token symbol is required.";
      else if (!/^[A-Z0-9]{1,12}$/.test(symbol)) {
        e.tokenSymbol = "Use 1–12 uppercase letters or digits.";
      }
    }
    if (step === 1) {
      e.allocation = parsed.allocation.error;
      if (!e.allocation && !fitsUint64(parsed.allocation.value!)) {
        e.allocation = "Value is too large for the contract's Uint<64> field.";
      }
    }
    if (step === 3) {
      e.durationHours = parsed.durationHours.error;
      if (!e.durationHours && parsed.durationHours.value! > 8760n) {
        e.durationHours = "Keep the bidding window under a year (8760 hours).";
      }
    }
    if (step === 4) {
      e.minimumBid = parsed.minimumBid.error;
      e.minimumBidSize = parsed.minimumBidSize.error;
      e.maxAllocationPerBidder = parsed.maxPerBidder.error;

      const size = parsed.minimumBidSize.value;
      const max = parsed.maxPerBidder.value;
      const allocation = parsed.allocation.value;
      // commitBid asserts amount >= minimumBidSize AND amount <=
      // maxAllocationPerBidder. If the first exceeds the second, no bid can
      // ever satisfy both and the auction is dead on arrival.
      if (!e.minimumBidSize && !e.maxAllocationPerBidder && size! > max!) {
        e.maxAllocationPerBidder =
          "Max per bidder must be at least the minimum bid size, or no bid can be valid.";
      }
      if (!e.maxAllocationPerBidder && allocation !== undefined && max! > allocation) {
        e.maxAllocationPerBidder = "Cannot exceed the total allocation.";
      }
    }
    return e;
  }, [step, form.tokenSymbol, parsed]);

  const stepValid = Object.values(stepErrors).every((v) => !v);

  function next() {
    if (!stepValid) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep((s) => s + 1);
  }

  async function handleLaunch() {
    if (!wallet) {
      openConnectModal();
      return;
    }
    setError(null);

    // Re-validate everything at the point of no return. Per-step checks only
    // cover the step being left, and these deploy a real contract.
    const values = {
      allocation: parsed.allocation.value,
      durationHours: parsed.durationHours.value,
      minimumBid: parsed.minimumBid.value,
      minimumBidSize: parsed.minimumBidSize.value,
      maxPerBidder: parsed.maxPerBidder.value,
    };
    const missing = Object.entries(values)
      .filter(([, v]) => v === undefined)
      .map(([k]) => k);
    if (missing.length > 0 || !form.tokenSymbol.trim()) {
      setError("Some auction parameters are missing or invalid. Step back and check each field.");
      return;
    }

    try {
      const now = BigInt(Math.floor(Date.now() / 1000));
      const tokenSymbol = encodeSymbol(form.tokenSymbol.trim());

      setStage("deploying");
      const { contractAddress } = await deployAuction(wallet, {
        tokenSymbol,
        allocation: values.allocation!,
        settlementAssetCode: encodeSymbol(form.settlementAsset),
        startTime: now,
        endTime: now + values.durationHours! * 3600n,
        minimumBid: values.minimumBid!,
        minimumBidSize: values.minimumBidSize!,
        maxAllocationPerBidder: values.maxPerBidder!,
      });
      // Recorded before anything else can fail — a deployed contract whose
      // address is lost is unrecoverable.
      setDeployedAddress(contractAddress);

      setStage("registering");
      await registerAuction(wallet, contractAddressToBytes32(contractAddress));

      // The contract deploys in CREATED, and commitBid asserts status ==
      // ACTIVE. Without this call every bid on the new auction fails, which
      // is exactly what the previous version shipped.
      setStage("opening");
      await openAuction(wallet, contractAddress);

      setStage("done");
    } catch (err) {
      setStage(null);
      setError(
        err instanceof Error
          ? err.message
          : "The transaction failed. Check that the network and proof server are reachable."
      );
    }
  }

  if (stage === "done" && deployedAddress) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center">
        <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 size={28} aria-hidden />
        </span>
        <h1 className="font-display text-2xl">Auction is live</h1>
        <p className="mt-2 text-sm text-muted">
          {form.tokenSymbol} deployed, registered, and open for sealed bids.
        </p>
        <p className="mt-4 text-xs">
          <Address value={deployedAddress} lead={12} tail={10} copyable />
        </p>
        <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row">
          <Button className="flex-1" asChild>
            <Link href={`/auctions/${deployedAddress}`}>Open auction</Link>
          </Button>
          <Button variant="outline" className="flex-1" asChild>
            <Link href="/auctions">All auctions</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Narrowed to a value, not a boolean: TypeScript cannot infer `stage` is
  // non-null from a separate `launching` flag, so indexing stageLabel with it
  // would not type-check.
  const activeStage = stage !== null && stage !== "done" ? stage : null;
  const launching = activeStage !== null;

  return (
    <div className="mx-auto max-w-2xl px-5 py-6 sm:py-10">
      <h1 className="mb-6 font-display text-3xl">Create an auction</h1>

      <Stepper steps={steps} currentStep={step} />

      {/* A partial failure leaves a real contract on-chain. Surfacing the
          address is the difference between recoverable and not. */}
      {error && deployedAddress && (
        <Alert tone="warning" title="Auction deployed, but a later step failed" className="mt-6">
          <p>{error}</p>
          <p className="mt-2">
            The contract exists at <Address value={deployedAddress} copyable />. Save this address —
            you can finish registering and opening it from the auction page.
          </p>
        </Alert>
      )}
      {error && !deployedAddress && (
        <Alert tone="danger" title="Couldn't create the auction" className="mt-6">
          {error}
        </Alert>
      )}

      <Card className="my-8 p-5 sm:p-6">
        {step === 0 && (
          <div>
            <p className="mb-4 font-medium">Token symbol</p>
            <Field
              label="Symbol"
              error={showErrors ? stepErrors.tokenSymbol : undefined}
              hint="Written to the ledger as Bytes<32>. Uppercase letters and digits, up to 12 characters."
              inputProps={{
                placeholder: "ABC",
                autoFocus: true,
                spellCheck: false,
                value: form.tokenSymbol,
                onChange: (e) => set("tokenSymbol", e.target.value.toUpperCase().slice(0, 12)),
              }}
            />
          </div>
        )}

        {step === 1 && (
          <div>
            <p className="mb-4 font-medium">Define allocation</p>
            <Field
              label="Amount for sale"
              suffix={form.tokenSymbol || "tokens"}
              error={showErrors ? stepErrors.allocation : undefined}
              className="mb-5"
              inputProps={{
                inputMode: "numeric",
                placeholder: "0",
                value: form.allocation,
                onChange: (e) => set("allocation", e.target.value),
              }}
            />
            <p className="mb-1.5 text-sm font-medium">Settlement asset</p>
            <div className="flex gap-2">
              {(["USDC", "USDT"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => set("settlementAsset", a)}
                  aria-pressed={form.settlementAsset === a}
                  className={cn(
                    "cursor-pointer rounded-lg border px-4 py-2 font-mono text-sm transition-colors",
                    form.settlementAsset === a
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border-strong hover:border-accent"
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              Recorded as the auction&apos;s settlement asset code. The contract does not move
              tokens — settlement execution is out of scope for this build.
            </p>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="mb-4 font-medium">Auction mechanism</p>
            <div className="rounded-lg border border-accent bg-accent-soft p-4">
              <p className="font-mono text-sm text-accent">Uniform-price sealed bid</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Every bid that meets the clearing price pays that same price. Bids are committed as
                hashes and stay private; the clearing price is published once at settlement.
              </p>
            </div>
            <p className="mt-3 text-xs text-muted">
              This is the only mechanism this contract implements.
            </p>
          </div>
        )}

        {step === 3 && (
          <div>
            <p className="mb-4 font-medium">Set duration</p>
            <Field
              label="Bidding window"
              suffix="hours"
              error={showErrors ? stepErrors.durationHours : undefined}
              hint="Stored as endTime. Nothing on-chain enforces it — bidding stops when closeAuction() is called."
              inputProps={{
                inputMode: "numeric",
                placeholder: "48",
                value: form.durationHours,
                onChange: (e) => set("durationHours", e.target.value),
              }}
            />
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-col gap-4">
            <p className="font-medium">Define rules</p>
            <Field
              label={`Reserve price (${form.settlementAsset})`}
              suffix={form.settlementAsset}
              error={showErrors ? stepErrors.minimumBid : undefined}
              hint="Bids below this price are rejected by the circuit."
              inputProps={{
                inputMode: "decimal",
                placeholder: "0.00",
                value: form.minimumBid,
                onChange: (e) => set("minimumBid", e.target.value),
              }}
            />
            <Field
              label="Minimum bid size"
              suffix={form.tokenSymbol || "tokens"}
              error={showErrors ? stepErrors.minimumBidSize : undefined}
              inputProps={{
                inputMode: "numeric",
                placeholder: "0",
                value: form.minimumBidSize,
                onChange: (e) => set("minimumBidSize", e.target.value),
              }}
            />
            <Field
              label="Max allocation per bidder"
              suffix={form.tokenSymbol || "tokens"}
              error={showErrors ? stepErrors.maxAllocationPerBidder : undefined}
              inputProps={{
                inputMode: "numeric",
                placeholder: "0",
                value: form.maxAllocationPerBidder,
                onChange: (e) => set("maxAllocationPerBidder", e.target.value),
              }}
            />
          </div>
        )}

        {step === 5 && (
          <div>
            <p className="mb-4 font-medium">Review</p>
            <p className="mb-2 font-mono text-xs uppercase tracking-wide text-muted-2">
              Written to public ledger state
            </p>
            <div className="mb-5 border-t border-border pt-1">
              <DataRow label="Token" value={form.tokenSymbol} />
              <DataRow
                label="Allocation"
                value={`${formatToken(parsed.allocation.value ?? 0n)} ${form.tokenSymbol}`}
              />
              <DataRow label="Settlement asset" value={form.settlementAsset} />
              <DataRow label="Bidding window" value={`${form.durationHours}h`} />
              <DataRow
                label="Reserve price"
                value={`${formatPrice(parsed.minimumBid.value ?? 0n)} ${form.settlementAsset}`}
              />
              <DataRow
                label="Minimum bid size"
                value={`${formatToken(parsed.minimumBidSize.value ?? 0n)} ${form.tokenSymbol}`}
              />
              <DataRow
                label="Max per bidder"
                value={`${formatToken(parsed.maxPerBidder.value ?? 0n)} ${form.tokenSymbol}`}
              />
              <DataRow label="Mechanism" value="Uniform-price" mono={false} />
            </div>
            <p className="mb-2 font-mono text-xs uppercase tracking-wide text-muted-2">
              Never written to the ledger
            </p>
            <div className="border-t border-border pt-1">
              <DataRow label="Each bid's amount" value="Witness only" mono={false} />
              <DataRow label="Each bid's price" value="Witness only" mono={false} />
              <DataRow label="Per-bidder allocation" value="Not recorded" mono={false} />
            </div>

            <Alert tone="info" className="mt-5">
              Launching runs three transactions: deploy the auction contract, register it for
              discovery, then open bidding.
            </Alert>
          </div>
        )}
      </Card>

      {activeStage && (
        <Alert tone="info" className="mb-4">
          {stageLabel[activeStage]}
        </Alert>
      )}

      <div className="flex gap-3">
        {step > 0 && (
          <Button
            variant="outline"
            size="lg"
            disabled={launching}
            onClick={() => {
              setShowErrors(false);
              setStep((s) => s - 1);
            }}
          >
            <ArrowLeft size={16} aria-hidden /> Back
          </Button>
        )}
        {step < steps.length - 1 ? (
          <Button size="lg" className="flex-1" onClick={next}>
            Continue <ArrowRight size={16} aria-hidden />
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={handleLaunch} loading={launching}>
            {activeStage ? stageLabel[activeStage] : "Deploy & open auction"}
          </Button>
        )}
      </div>
    </div>
  );
}
