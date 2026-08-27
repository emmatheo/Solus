import { Lock, Eye, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function PrivacyIndicator({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-full border border-border-strong bg-surface-sunken text-muted",
        className
      )}
      title="Bid terms remain private"
    >
      <Lock size={13} aria-hidden />
      <span className="sr-only">Bid terms remain private</span>
    </span>
  );
}

/**
 * Names the exact ledger fields behind each category. The previous copy
 * ("Protected user state", "Cryptographically provable condition") described
 * the categories without ever saying which value falls into which — which is
 * the only thing a reader actually needs from this legend.
 */
const legendItems = [
  {
    icon: Eye,
    label: "Public",
    description:
      "Auction rules, allocation, timing, the number of sealed bids, and the final clearing price.",
  },
  {
    icon: Lock,
    label: "Private",
    description:
      "Each bid's amount and price. Supplied as circuit witnesses — the ledger stores only a commitment hash.",
  },
  {
    icon: ShieldCheck,
    label: "Verifiable",
    description:
      "That a given commitment was recorded, and that the settled total never exceeds the locked allocation.",
  },
];

export function PrivacyLegend({ className }: { className?: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-3", className)}>
      {legendItems.map(({ icon: Icon, label, description }) => (
        <div key={label} className="flex items-start gap-3 rounded-lg border border-border p-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Icon size={15} aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium">{label}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
