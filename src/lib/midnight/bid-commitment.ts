/**
 * Recomputes a sealed bid's commitment hash off-chain, using the same
 * primitive and the same type descriptor the generated circuit uses.
 *
 * The auction circuit computes:
 *   persistentCommit<Vector<2, Uint<64>>>([amount, price], salt)
 * (auction.compact, commitBid). The generated contract expresses that as
 * `__compactRuntime.persistentCommit(_descriptor_5, value, rand)` where
 * `_descriptor_5 = CompactTypeVector(2, CompactTypeUnsignedInteger(2^64-1, 8))`
 * — see src/generated/auction/index.js. Mirroring it here lets the bidder
 * reproduce their own commitment locally from the (amount, price, salt)
 * they already hold, which is what `verifyCommitment()` takes as input.
 *
 * Without this the app could only ever store the salt, and had no way to
 * ask the contract whether a given bid was actually recorded.
 */

import {
  CompactTypeUnsignedInteger,
  CompactTypeVector,
  persistentCommit,
} from "@midnight-ntwrk/compact-runtime";

/** Largest value a Compact `Uint<64>` field can hold. */
export const UINT64_MAX = 18446744073709551615n;

const UINT64 = new CompactTypeUnsignedInteger(UINT64_MAX, 8);
const BID_TUPLE = new CompactTypeVector(2, UINT64);

export function computeBidCommitment(
  amount: bigint,
  maxPriceCents: bigint,
  salt: Uint8Array
): Uint8Array {
  return persistentCommit(BID_TUPLE, [amount, maxPriceCents], salt) as Uint8Array;
}

/** True if a value fits the Uint<64> ledger fields the contract uses. */
export function fitsUint64(value: bigint): boolean {
  return value >= 0n && value <= UINT64_MAX;
}
