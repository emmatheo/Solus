import { cn } from "@/lib/utils";

interface TokenAvatarProps {
  symbol: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeMap = {
  sm: "h-8 w-8 text-[10px]",
  md: "h-10 w-10 text-xs",
  lg: "h-12 w-12 text-sm",
};

/**
 * Fixed hues rather than theme tokens: these are identity colours for a
 * token, so they should stay the same in light and dark. All six are dark
 * enough to carry white lettering at AA in both themes.
 */
const palette = ["#3538CD", "#1F2937", "#B45309", "#0F766E", "#6D28D9", "#B91C1C"];

/**
 * Deterministic accent per token symbol, so cards stay visually distinct
 * without a token logo registry. The hash accumulates across the whole
 * symbol before reducing — the previous version applied the modulo on every
 * iteration, which collapsed most of the input into the same few buckets.
 */
function colorForSymbol(symbol: string): string {
  let hash = 0;
  for (const ch of symbol) {
    hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

export function TokenAvatar({ symbol, size = "md", className }: TokenAvatarProps) {
  const initial = symbol.trim().slice(0, 1).toUpperCase();
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-mono font-medium text-white",
        sizeMap[size],
        className
      )}
      style={{ backgroundColor: colorForSymbol(symbol) }}
      aria-hidden
    >
      {initial || "?"}
    </div>
  );
}
