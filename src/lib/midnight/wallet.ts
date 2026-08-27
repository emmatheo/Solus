"use client";

import type { ConnectedAPI, InitialAPI } from "@midnight-ntwrk/dapp-connector-api";
import { getNetworkConfig } from "./network";

// Ensures window.midnight's global augmentation from the connector API
// package is loaded.
import "@midnight-ntwrk/dapp-connector-api";

export interface WalletConnection {
  api: ConnectedAPI;
  rdns: string;
  name: string;
  shieldedAddress: string;
  unshieldedAddress: string;
  /**
   * Shielded coin / encryption public keys, captured at connect time.
   *
   * midnight-js-contracts' WalletProvider exposes these as *synchronous*
   * getters, but the DApp Connector only offers them through an async
   * call — so they have to be fetched once here and carried on the
   * connection. Previously they were dropped, and the provider bridge threw
   * unconditionally from both getters, which made every transaction
   * (deploy, commitBid, settle) fail before it could be balanced.
   */
  coinPublicKey: string;
  encryptionPublicKey: string;
}

/**
 * Lists wallets that have injected the DApp Connector API into
 * `window.midnight` (e.g. Lace, once its Midnight-beta build is installed).
 * Returns an empty array outside the browser or if no compatible wallet is
 * present — callers should surface that as "install a Midnight wallet"
 * rather than silently failing.
 */
export function listAvailableWallets(): { key: string; wallet: InitialAPI }[] {
  if (typeof window === "undefined" || !window.midnight) return [];
  return Object.entries(window.midnight).map(([key, wallet]) => ({ key, wallet }));
}

/**
 * The connector returns the shielded address alongside its coin and
 * encryption public keys. Field naming has moved around across connector
 * versions, so each key is looked up under the names this SDK generation
 * uses and the call fails with a specific message if none matches —
 * better than handing `undefined` to the proof server.
 */
function pickKey(source: Record<string, unknown>, names: string[], label: string): string {
  for (const name of names) {
    const value = source[name];
    if (typeof value === "string" && value.length > 0) return value;
  }
  throw new Error(
    `Wallet did not return ${label}. Looked for: ${names.join(", ")}. ` +
      `This build expects the Midnight DApp Connector API v4.`
  );
}

/**
 * Connects to a specific injected wallet by its `window.midnight` key.
 * Mirrors the connection example in the DApp Connector API docs:
 * https://docs.midnight.network/api-reference/dapp-connector
 */
export async function connectMidnightWallet(walletKey: string): Promise<WalletConnection> {
  const wallet = window.midnight?.[walletKey];
  if (!wallet) {
    throw new Error(
      `No wallet found at window.midnight.${walletKey}. Install a Midnight-compatible wallet (e.g. Lace) first.`
    );
  }

  const { networkId } = getNetworkConfig();
  const api = await wallet.connect(networkId);

  const shielded = (await api.getShieldedAddresses()) as unknown as Record<string, unknown>;
  const { unshieldedAddress } = await api.getUnshieldedAddress();

  return {
    api,
    rdns: wallet.rdns,
    name: wallet.name,
    shieldedAddress: pickKey(shielded, ["shieldedAddress", "address"], "a shielded address"),
    unshieldedAddress,
    coinPublicKey: pickKey(
      shielded,
      ["shieldedCoinPublicKey", "coinPublicKey"],
      "a shielded coin public key"
    ),
    encryptionPublicKey: pickKey(
      shielded,
      ["shieldedEncryptionPublicKey", "encryptionPublicKey"],
      "a shielded encryption public key"
    ),
  };
}
