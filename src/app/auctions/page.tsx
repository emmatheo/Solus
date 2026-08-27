"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Gavel, RefreshCw, Settings2 } from "lucide-react";
import {
  listAuctionViews,
  type AuctionListResult,
  type AuctionStatusLabel,
} from "@/lib/midnight/auction-view";
import { AuctionCard } from "@/components/auction/auction-card";
import { EmptyState } from "@/components/auction/empty-state";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuctionCardSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type FilterKey = AuctionStatusLabel | "all";

const filters: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Accepting bids" },
  { key: "created", label: "Not open" },
  { key: "closed", label: "Closed" },
  { key: "settled", label: "Settled" },
];

export default function AuctionsPage() {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [result, setResult] = useState<AuctionListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      setResult(await listAuctionViews());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load auctions.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const auctions = useMemo(() => result?.auctions ?? [], [result]);

  const counts = useMemo(() => {
    const byStatus = new Map<FilterKey, number>([["all", auctions.length]]);
    for (const a of auctions) byStatus.set(a.status, (byStatus.get(a.status) ?? 0) + 1);
    return byStatus;
  }, [auctions]);

  const filtered = useMemo(
    () => (filter === "all" ? auctions : auctions.filter((a) => a.status === filter)),
    [auctions, filter]
  );

  const loading = result === null && !error;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">Auctions</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load()}
          loading={refreshing}
          className="gap-1.5"
        >
          {!refreshing && <RefreshCw size={14} aria-hidden />}
          Refresh
        </Button>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap rounded-lg border border-border p-1">
          {filters.map((f) => {
            const count = counts.get(f.key) ?? 0;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={cn(
                  "cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors",
                  filter === f.key
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground"
                )}
              >
                {f.label}
                {!loading && (
                  <span className={cn("ml-1.5 font-mono text-xs", filter !== f.key && "text-muted-2")}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <Alert tone="danger" title="Couldn't reach the Midnight network" className="mb-6">
          {error}
        </Alert>
      )}

      {/* An address in the registry whose contract state won't load is a real
          signal — reporting it beats quietly shortening the list. */}
      {result && result.unreadable.length > 0 && (
        <Alert
          tone="warning"
          title={`${result.unreadable.length} registered auction${
            result.unreadable.length === 1 ? "" : "s"
          } could not be read`}
          className="mb-6"
        >
          The registry lists them, but their contract state didn&apos;t load — usually an indexer
          that is still catching up. {result.unreadable[0].reason}
        </Alert>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <AuctionCardSkeleton key={i} />
          ))}
        </div>
      ) : result && !result.registryConfigured ? (
        <EmptyState
          icon={Settings2}
          title="No registry configured"
          description={
            <>
              Auctions are discovered through the on-chain registry contract. Deploy it with{" "}
              <code className="font-mono text-xs">npm run deploy:registry</code> and set{" "}
              <code className="break-hex font-mono text-xs">
                NEXT_PUBLIC_REGISTRY_CONTRACT_ADDRESS
              </code>
              .
            </>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Gavel}
          title={auctions.length === 0 ? "No auctions registered yet" : `No auctions in this state`}
          description={
            auctions.length === 0
              ? "Every auction that gets deployed registers itself here. Create the first one."
              : "Try another filter above."
          }
          action={
            auctions.length === 0 ? (
              <Button className="mt-2" asChild>
                <Link href="/create">Create an auction</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((auction) => (
            <AuctionCard key={auction.contractAddress} auction={auction} />
          ))}
        </div>
      )}
    </div>
  );
}
