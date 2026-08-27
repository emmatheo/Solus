"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, Wallet } from "lucide-react";
import { useWallet } from "./wallet-context";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { truncateMiddle } from "@/lib/utils";

export function WalletButton() {
  const { wallet, openConnectModal, disconnect } = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!wallet) {
    return (
      <Button variant="dark" size="sm" onClick={openConnectModal} className="gap-1.5">
        <Wallet size={14} aria-hidden />
        <span className="hidden sm:inline">Connect Wallet</span>
        <span className="sm:hidden">Connect</span>
      </Button>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      {/* Previously the whole button was a single click-to-disconnect
          target, with only a title attribute hinting at it — trivially hit
          by accident while trying to read or copy the address. */}
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-strong px-3.5 py-2 font-mono text-xs transition-colors hover:border-accent"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
        {truncateMiddle(wallet.unshieldedAddress, 6, 4)}
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-border bg-surface p-3 shadow-[var(--shadow-pop)]"
        >
          <p className="text-xs text-muted-2">{wallet.name}</p>
          <div className="mt-1 flex items-start justify-between gap-2">
            <p className="break-hex font-mono text-xs">{wallet.unshieldedAddress}</p>
            <CopyButton value={wallet.unshieldedAddress} label="Copy address" />
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              disconnect();
            }}
            className="mt-3 flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border-strong px-3 py-2 text-sm transition-colors hover:border-danger hover:text-danger"
          >
            <LogOut size={14} aria-hidden />
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
