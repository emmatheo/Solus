import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GridCard } from "@/components/ui/card";
import { PrivacyLegend } from "@/components/auction/privacy-indicator";

/**
 * The hero panel is a labelled schematic of the auction contract's ledger
 * layout, not a rendering of any auction. It previously showed a fictional
 * "NOVA" auction with "128" bidders and a bar chart of invented heights,
 * which read as live marketplace data.
 */
const ledgerFields = [
  { field: "allocation", value: "Uint<64>", visible: true },
  { field: "minimumBid", value: "Uint<64>", visible: true },
  { field: "endTime", value: "Uint<64>", visible: true },
  { field: "bidCount", value: "Counter", visible: true },
  { field: "bidCommitments", value: "Map<Bytes<32>, …>", visible: true },
  { field: "bidAmount", value: "witness", visible: false },
  { field: "bidMaxPrice", value: "witness", visible: false },
  { field: "bidSalt", value: "witness", visible: false },
];

const howItWorks = [
  {
    title: "Deploy the auction",
    detail: "Allocation, reserve price, bid limits and timing are written to the ledger, in public.",
  },
  {
    title: "Open bidding",
    detail: "The operator calls openAuction(); the contract starts accepting commitments.",
  },
  {
    title: "Commit sealed bids",
    detail:
      "Amount, price and a random salt stay on the bidder's device. Only persistentCommit(amount, price, salt) reaches the chain.",
  },
  {
    title: "Close bidding",
    detail: "closeAuction() stops further commitments. The bid count is public; the bids are not.",
  },
  {
    title: "Settle",
    detail:
      "The operator computes the uniform clearing price off-chain and publishes it with the total allocated.",
  },
  {
    title: "Verify",
    detail:
      "Anyone can check a commitment was recorded, and that the settled total never exceeded the locked allocation.",
  },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative border-b border-border bg-grid bg-grid-fade">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:pt-20 md:pb-24">
          <div className="grid gap-12 md:grid-cols-2 md:items-center md:gap-8">
            <div>
              <p className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 py-1 text-xs text-muted">
                <Lock size={11} aria-hidden />
                Sealed-bid token auctions
              </p>
              <h1 className="font-display text-[2.6rem] leading-[1.06] tracking-tight sm:text-6xl">
                Private bids.
                <br />
                Publicly verifiable
                <br />
                outcomes.
              </h1>
              <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted">
                A uniform-price token auction where every bid&apos;s amount and price stay on the
                bidder&apos;s own device, and the settlement anyone can check stays on-chain.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" asChild>
                  <Link href="/auctions">
                    Explore auctions <ArrowRight size={16} aria-hidden />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link href="/create">Create an auction</Link>
                </Button>
              </div>
              <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-2">
                <ShieldCheck size={13} aria-hidden />
                Built on Midnight, in Compact
              </p>
            </div>

            {/* Ledger schematic */}
            <GridCard className="p-6 sm:p-8">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-2">
                auction.compact
              </p>
              <p className="mt-1 text-sm text-muted">What the ledger does and doesn&apos;t hold</p>

              <ul className="mt-5 flex flex-col divide-y divide-border border-y border-border">
                {ledgerFields.map(({ field, value, visible }) => (
                  <li key={field} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      {visible ? (
                        <Eye size={13} className="shrink-0 text-muted-2" aria-hidden />
                      ) : (
                        <EyeOff size={13} className="shrink-0 text-accent" aria-hidden />
                      )}
                      <span className="truncate font-mono text-xs">{field}</span>
                    </span>
                    {visible ? (
                      <span className="shrink-0 font-mono text-xs text-muted">{value}</span>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          aria-hidden
                          className="hatch h-3 w-14 rounded-[2px] bg-accent-soft opacity-60"
                        />
                        <span className="font-mono text-xs text-accent">{value}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>

              <p className="mt-4 text-xs leading-relaxed text-muted-2">
                Witness values are read by the circuit on the bidder&apos;s machine and never
                written to the ledger — only their commitment hash is.
              </p>
            </GridCard>
          </div>
        </div>
      </section>

      {/* Why */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-3xl px-5 py-16 text-center">
          <p className="text-lg leading-relaxed text-foreground/90">
            A public order book tells every other bidder what demand looks like before allocation
            is decided. Bidders respond to each other instead of to the asset. Sealing the bids
            removes that signal, and settling on-chain means nobody has to take the outcome on
            trust.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="mb-10 font-mono text-xs uppercase tracking-widest text-muted-2">
            How it works
          </p>
          <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {howItWorks.map((step, i) => (
              <li key={step.title} className="border-t border-border pt-4">
                <p className="font-mono text-xs text-accent">{String(i + 1).padStart(2, "0")}</p>
                <p className="mt-2 font-medium">{step.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Privacy legend */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="mb-6 font-mono text-xs uppercase tracking-widest text-muted-2">
            What&apos;s public, private, and verifiable
          </p>
          <PrivacyLegend />
        </div>
      </section>

      {/* Scope */}
      <section>
        <div className="mx-auto max-w-3xl px-5 py-16">
          <p className="mb-4 font-mono text-xs uppercase tracking-widest text-muted-2">
            Current scope
          </p>
          <p className="text-sm leading-relaxed text-muted">
            Settlement publishes a clearing price that the auction operator computes off-chain;
            the contract checks that the total allocated never exceeds the locked allocation, but
            it does not yet prove in-circuit that the price is the correct uniform-price outcome
            over every committed bid. The contract also does not move tokens — settlement
            execution against the locked allocation is not wired up. Both are named in{" "}
            <code className="font-mono text-xs">contracts/README.md</code> rather than implied
            away.
          </p>
        </div>
      </section>
    </div>
  );
}
