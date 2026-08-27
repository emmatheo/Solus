/**
 * The auction contract deliberately never reveals bid amount/price — that's
 * the point. So the only place a bidder's own bid history can come from is
 * their own device. This stores exactly what commitBid() was called with,
 * keyed by wallet address, in localStorage. Nothing here is sample data —
 * it is written only by a real commitBid() call that resolved.
 *
 * Every read is validated. localStorage is user-writable, shared across
 * every tab, and survives redeploys, so a record written by an older build
 * (or edited by hand) can be any shape at all; an unvalidated `JSON.parse`
 * put that straight into `BigInt(...)` at render time and took the whole
 * page down with it.
 */

const STORAGE_VERSION = 2;

export interface LocalBidRecord {
  auctionContractAddress: string;
  /** The real persistentCommit hash written to the ledger, hex-encoded. */
  commitmentHex: string;
  /** The blinding salt behind that commitment, hex-encoded. */
  saltHex: string;
  /** Token amount, a Uint<64> serialized as a decimal string. */
  amount: string;
  /** Max price in integer cents, a Uint<64> serialized as a decimal string. */
  maxPrice: string;
  /** ISO 8601 timestamp. */
  submittedAt: string;
}

interface StoredPayload {
  version: number;
  bids: LocalBidRecord[];
}

function storageKey(walletAddress: string) {
  return `seal:bids:${walletAddress}`;
}

/** Pre-v2 key, where `commitmentHex` actually held the salt. */
function legacyStorageKey(walletAddress: string) {
  return `sealbid:bids:${walletAddress}`;
}

function isDecimalString(value: unknown): value is string {
  return typeof value === "string" && /^\d+$/.test(value);
}

function isHexString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && /^[0-9a-f]+$/i.test(value);
}

function isValidRecord(value: unknown): value is LocalBidRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.auctionContractAddress === "string" &&
    r.auctionContractAddress.length > 0 &&
    isHexString(r.commitmentHex) &&
    isHexString(r.saltHex) &&
    isDecimalString(r.amount) &&
    isDecimalString(r.maxPrice) &&
    typeof r.submittedAt === "string" &&
    !Number.isNaN(Date.parse(r.submittedAt))
  );
}

export function getLocalBids(walletAddress: string): LocalBidRecord[] {
  if (typeof window === "undefined") return [];
  const raw = readItem(storageKey(walletAddress));
  if (raw === null) return migrateLegacy(walletAddress);
  try {
    const parsed = JSON.parse(raw) as unknown;
    const bids =
      typeof parsed === "object" && parsed !== null && Array.isArray((parsed as StoredPayload).bids)
        ? (parsed as StoredPayload).bids
        : [];
    // Drop unreadable entries rather than throwing: one corrupt record
    // should not hide every other bid the user has made.
    return (bids as unknown[]).filter(isValidRecord);
  } catch {
    return [];
  }
}

export function recordLocalBid(walletAddress: string, record: LocalBidRecord) {
  if (typeof window === "undefined") return;
  const existing = getLocalBids(walletAddress);
  // commitBid is not idempotent, but a retry after a timeout can produce a
  // duplicate record for one on-chain commitment. Key on the commitment.
  const deduped = existing.filter((b) => b.commitmentHex !== record.commitmentHex);
  deduped.push(record);
  writePayload(walletAddress, deduped);
}

export function removeLocalBid(walletAddress: string, commitmentHex: string) {
  if (typeof window === "undefined") return;
  const remaining = getLocalBids(walletAddress).filter((b) => b.commitmentHex !== commitmentHex);
  writePayload(walletAddress, remaining);
}

function writePayload(walletAddress: string, bids: LocalBidRecord[]) {
  const payload: StoredPayload = { version: STORAGE_VERSION, bids };
  try {
    window.localStorage.setItem(storageKey(walletAddress), JSON.stringify(payload));
  } catch (err) {
    // Quota exhaustion or a storage-blocking browser setting. Losing the
    // record means losing the only copy of the bid terms, so this must not
    // fail silently — the caller surfaces it to the user.
    throw new Error(
      "Couldn't save this bid to local storage. Your bid terms exist only on this device — " +
        "copy them somewhere safe before leaving this page. " +
        (err instanceof Error ? err.message : "")
    );
  }
}

function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * v1 stored `{ commitmentHex }` that actually held the *salt*, and had no
 * separate salt field. The true commitment cannot be recovered from that
 * alone without recomputing it, so migration keeps the terms and marks the
 * salt correctly; callers recompute the commitment when they need it.
 */
function migrateLegacy(walletAddress: string): LocalBidRecord[] {
  const raw = readItem(legacyStorageKey(walletAddress));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const migrated = parsed.flatMap((entry): LocalBidRecord[] => {
      if (typeof entry !== "object" || entry === null) return [];
      const r = entry as Record<string, unknown>;
      const salt = isHexString(r.salt) ? r.salt : isHexString(r.commitmentHex) ? r.commitmentHex : null;
      if (
        salt === null ||
        typeof r.auctionContractAddress !== "string" ||
        !isDecimalString(r.amount) ||
        !isDecimalString(r.maxPrice)
      ) {
        return [];
      }
      return [
        {
          auctionContractAddress: r.auctionContractAddress,
          commitmentHex: salt, // placeholder; recomputed on demand from salt + terms
          saltHex: salt,
          amount: r.amount,
          maxPrice: r.maxPrice,
          submittedAt:
            typeof r.submittedAt === "string" && !Number.isNaN(Date.parse(r.submittedAt))
              ? r.submittedAt
              : new Date().toISOString(),
        },
      ];
    });
    if (migrated.length > 0) writePayload(walletAddress, migrated);
    return migrated;
  } catch {
    return [];
  }
}
