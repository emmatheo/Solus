import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Prices are held on-chain as integer minor units (cents) in a Uint<64>, and
 * token amounts as whole Uint<64> units. Both can exceed Number.MAX_SAFE_INTEGER,
 * so every formatter here takes a bigint and never routes through Number().
 */
export const PRICE_SCALE = 100n;

/** Formats an integer-cents settlement price, e.g. 183n -> "1.83". */
export function formatPrice(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / PRICE_SCALE;
  const frac = abs % PRICE_SCALE;
  const body = `${groupDigits(whole)}.${frac.toString().padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}

/** Formats a whole token amount with thousands separators. */
export function formatToken(amount: bigint): string {
  const negative = amount < 0n;
  const body = groupDigits(negative ? -amount : amount);
  return negative ? `-${body}` : body;
}

/**
 * Multiplies a token amount by a per-token price in cents, returning a
 * formatted settlement total. Stays in bigint the whole way — `amount` is
 * routinely large enough that Number() would lose precision.
 */
export function formatSettlement(amount: bigint, priceCents: bigint): string {
  return formatPrice(amount * priceCents);
}

function groupDigits(value: bigint): string {
  const digits = value.toString();
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }
  return out;
}

/** Percentage of `total` represented by `part`, clamped to 0-100. */
export function percentOf(part: bigint, total: bigint): number {
  if (total <= 0n) return 0;
  const scaled = Number((part * 10000n) / total) / 100;
  return Math.max(0, Math.min(100, scaled));
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True once the target has passed. */
  elapsed: boolean;
}

export function countdownParts(target: Date, now: Date = new Date()): CountdownParts {
  const diffMs = target.getTime() - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, elapsed: true };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    elapsed: false,
  };
}

/**
 * Countdown label that keeps days visible — the previous HH:MM:SS-only form
 * rendered a two-day auction as "48:00:00", which reads as a clock time.
 */
export function formatCountdown(target: Date, now: Date = new Date()): string {
  const { days, hours, minutes, seconds, elapsed } = countdownParts(target, now);
  if (elapsed) return "Ended";
  const pad = (n: number) => n.toString().padStart(2, "0");
  if (days > 0) return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/** Middle-truncates a long identifier for display, keeping both ends. */
export function truncateMiddle(value: string, lead = 8, tail = 6): string {
  if (value.length <= lead + tail + 1) return value;
  return `${value.slice(0, lead)}…${value.slice(-tail)}`;
}

export function formatDateTime(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export interface ParseResult<T> {
  value?: T;
  error?: string;
}

/**
 * Parses a whole-number field (token amounts, durations) into a bigint.
 * The form inputs are `type="number"`, which happily yields "", "1e5" and
 * "1.5" — all of which BigInt() either throws on or silently misreads, so
 * they are rejected here with a message a user can act on.
 */
export function parseWholeNumber(raw: string, label: string): ParseResult<bigint> {
  const trimmed = raw.trim();
  if (trimmed === "") return { error: `${label} is required.` };
  if (!/^\d+$/.test(trimmed)) return { error: `${label} must be a whole number.` };
  const value = BigInt(trimmed);
  if (value <= 0n) return { error: `${label} must be greater than zero.` };
  return { value };
}

/**
 * Parses a decimal price into integer cents without going through
 * floating point — `Math.round(Number("0.07") * 100)` is the kind of
 * conversion that silently drops a unit on some inputs.
 */
export function parsePriceToCents(raw: string, label: string): ParseResult<bigint> {
  const trimmed = raw.trim();
  if (trimmed === "") return { error: `${label} is required.` };
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) {
    return { error: `${label} must be a number with at most 2 decimal places.` };
  }
  const [, whole, frac = ""] = match;
  const value = BigInt(whole) * PRICE_SCALE + BigInt(frac.padEnd(2, "0"));
  if (value <= 0n) return { error: `${label} must be greater than zero.` };
  return { value };
}
