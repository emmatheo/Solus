"use client";

import { X, ShieldCheck, Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import type { InitialAPI } from "@midnight-ntwrk/dapp-connector-api";
import { Alert } from "@/components/ui/alert";

interface ConnectWalletModalProps {
  open: boolean;
  connecting: boolean;
  error: string | null;
  availableWallets: { key: string; wallet: InitialAPI }[];
  onClose: () => void;
  onConnect: (key: string) => void;
}

export function ConnectWalletModal({
  open,
  connecting,
  error,
  availableWallets,
  onClose,
  onConnect,
}: ConnectWalletModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;

    // Move focus into the dialog. Without this, focus stays on the page
    // behind it — a keyboard user tabs through the whole page before
    // reaching the wallet buttons, and a screen reader never announces that
    // a dialog opened at all.
    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    // Stop the page behind the dialog from scrolling under it.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--overlay)] backdrop-blur-[2px] md:items-center"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-wallet-title"
        className="w-full max-w-sm rounded-t-2xl border border-border bg-surface p-6 shadow-[var(--shadow-sheet)] md:rounded-2xl md:shadow-[var(--shadow-pop)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 id="connect-wallet-title" className="font-display text-xl">
            Connect wallet
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-foreground"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="mb-6 flex flex-col items-center gap-4 rounded-lg border border-border bg-grid bg-[length:16px_16px] py-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border-strong bg-surface">
            <ShieldCheck size={26} className="text-accent" aria-hidden />
          </div>
          <p className="max-w-[240px] text-center text-sm text-muted">
            Your wallet signs and pays for transactions. Bid terms are proven locally and never
            sent to this site.
          </p>
        </div>

        {error && (
          <Alert tone="danger" className="mb-4">
            {error}
          </Alert>
        )}

        {availableWallets.length === 0 ? (
          <div className="rounded-lg border border-border-strong px-4 py-3.5 text-center text-sm text-muted">
            No Midnight wallet detected. Install a Midnight-compatible wallet (e.g. the Lace
            Midnight beta) and reload this page.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {availableWallets.map(({ key, wallet }) => (
              <button
                key={key}
                type="button"
                onClick={() => onConnect(key)}
                disabled={connecting}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border-strong px-4 py-3.5 text-sm font-medium transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-70"
              >
                <span>{wallet.name}</span>
                {connecting ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
