/**
 * The auction contract deliberately never reveals bid amount/price — that's
 * the point. So the only place a bidder's own bid history can come from is
 * their own device. This stores exactly what commitBid() actually returned,
 * keyed by wallet address, in localStorage. Nothing here is sample data —
 * it's populated only by real commitBid() calls.
 */

export interface LocalBidRecord {
  auctionContractAddress: string;
  commitmentHex: string;
  amount: string; // bigint serialized as string
  maxPrice: string;
  salt: string; // hex
  submittedAt: string; // ISO
}

function storageKey(walletAddress: string) {
  return `sealbid:bids:${walletAddress}`;
}

export function recordLocalBid(walletAddress: string, record: LocalBidRecord) {
  if (typeof window === "undefined") return;
  const existing = getLocalBids(walletAddress);
  existing.push(record);
  window.localStorage.setItem(storageKey(walletAddress), JSON.stringify(existing));
}

export function getLocalBids(walletAddress: string): LocalBidRecord[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(storageKey(walletAddress));
  if (!raw) return [];
  try {
    return JSON.parse(raw) as LocalBidRecord[];
  } catch {
    return [];
  }
}
