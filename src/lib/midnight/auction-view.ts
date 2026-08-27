import { readAuctionState } from "./auction";
import { listRegisteredAuctions } from "./registry";
import { getRegistryAddress } from "./network";
import { decodeSymbol } from "./encoding";

export const AUCTION_STATUS = ["created", "active", "closed", "settled"] as const;
export type AuctionStatusLabel = (typeof AUCTION_STATUS)[number];

export interface AuctionView {
  contractAddress: string;
  status: AuctionStatusLabel;
  tokenSymbol: string;
  allocation: bigint;
  settlementAssetCode: string;
  startTime: bigint;
  endTime: bigint;
  minimumBid: bigint;
  minimumBidSize: bigint;
  maxAllocationPerBidder: bigint;
  clearingPrice: bigint;
  totalAllocated: bigint;
  bidCount: bigint;
}

/** Reads one auction's real ledger state and shapes it for display. */
export async function fetchAuctionView(contractAddress: string): Promise<AuctionView> {
  const ledger = await readAuctionState(contractAddress);
  return {
    contractAddress,
    status: AUCTION_STATUS[ledger.status] ?? "created",
    tokenSymbol: decodeSymbol(ledger.tokenSymbol),
    allocation: ledger.allocation,
    settlementAssetCode: decodeSymbol(ledger.settlementAssetCode),
    startTime: ledger.startTime,
    endTime: ledger.endTime,
    minimumBid: ledger.minimumBid,
    minimumBidSize: ledger.minimumBidSize,
    maxAllocationPerBidder: ledger.maxAllocationPerBidder,
    clearingPrice: ledger.clearingPrice,
    totalAllocated: ledger.totalAllocated,
    bidCount: ledger.bidCount,
  };
}

export interface AuctionListResult {
  auctions: AuctionView[];
  /** Registered addresses whose ledger state could not be read. */
  unreadable: { contractAddress: string; reason: string }[];
  /** False when NEXT_PUBLIC_REGISTRY_CONTRACT_ADDRESS is unset. */
  registryConfigured: boolean;
}

/**
 * Reads every auction registered in the registry contract.
 *
 * Addresses that fail to load are reported rather than dropped. The previous
 * version filtered rejected reads out silently, so an unreachable indexer and
 * a genuinely empty registry produced the same empty list — the UI then told
 * the user "no auctions exist" when it simply could not see them.
 */
export async function listAuctionViews(): Promise<AuctionListResult> {
  const registryConfigured = Boolean(getRegistryAddress());
  if (!registryConfigured) {
    return { auctions: [], unreadable: [], registryConfigured: false };
  }

  const addresses = await listRegisteredAuctions();
  const results = await Promise.allSettled(addresses.map(fetchAuctionView));

  const auctions: AuctionView[] = [];
  const unreadable: AuctionListResult["unreadable"] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      auctions.push(result.value);
    } else {
      unreadable.push({
        contractAddress: addresses[i],
        reason: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    }
  });

  // Newest first — registry ids are assigned in order, so the last
  // registered address is the most recent auction.
  auctions.reverse();
  return { auctions, unreadable, registryConfigured: true };
}

/**
 * The contract's `status` field is the only authority on what calls are
 * legal — `commitBid` asserts `status == ACTIVE`, so wall-clock time alone
 * never decides whether a bid can be placed. `endTime` is descriptive
 * metadata that nothing on-chain enforces; an auction stays ACTIVE until
 * someone actually calls `closeAuction()`.
 */
export function acceptsBids(auction: AuctionView): boolean {
  return auction.status === "active";
}

export function hasEnded(auction: AuctionView, now: Date = new Date()): boolean {
  return Number(auction.endTime) * 1000 <= now.getTime();
}

/** True when the bidding window has lapsed but nobody has closed it yet. */
export function isOverdueForClose(auction: AuctionView, now: Date = new Date()): boolean {
  return auction.status === "active" && hasEnded(auction, now);
}

export function startDate(auction: AuctionView): Date {
  return new Date(Number(auction.startTime) * 1000);
}

export function endDate(auction: AuctionView): Date {
  return new Date(Number(auction.endTime) * 1000);
}

const STATUS_COPY: Record<AuctionStatusLabel, { label: string; detail: string }> = {
  created: {
    label: "Not open",
    detail: "Deployed, but bidding has not been opened yet.",
  },
  active: {
    label: "Accepting bids",
    detail: "Sealed bids are being committed. Terms stay private.",
  },
  closed: {
    label: "Bidding closed",
    detail: "No further bids accepted. Awaiting settlement.",
  },
  settled: {
    label: "Settled",
    detail: "Clearing price and total allocation are published on-chain.",
  },
};

export function statusCopy(status: AuctionStatusLabel) {
  return STATUS_COPY[status];
}

/**
 * Re-checks a bid against the same public rules `commitBid` asserts on-chain
 * (auction.compact: minimumBidSize, minimumBid, maxAllocationPerBidder).
 *
 * These are all public ledger values, so checking them locally leaks nothing
 * — and it matters because the alternative is generating a zero-knowledge
 * proof, submitting it, and having the circuit reject the bid on an assert
 * the user could have been told about instantly.
 */
export function validateBid(
  auction: AuctionView,
  amount: bigint,
  maxPriceCents: bigint
): string | null {
  if (!acceptsBids(auction)) {
    return `This auction is not accepting bids (${statusCopy(auction.status).label.toLowerCase()}).`;
  }
  if (amount < auction.minimumBidSize) {
    return `Amount is below the ${formatAmount(auction.minimumBidSize)} ${auction.tokenSymbol} minimum bid size.`;
  }
  if (amount > auction.maxAllocationPerBidder) {
    return `Amount exceeds the ${formatAmount(auction.maxAllocationPerBidder)} ${auction.tokenSymbol} cap per bidder.`;
  }
  if (maxPriceCents < auction.minimumBid) {
    return `Maximum price is below the auction's reserve price.`;
  }
  return null;
}

function formatAmount(value: bigint): string {
  return value.toLocaleString("en-US");
}
