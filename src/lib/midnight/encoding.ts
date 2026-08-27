/** Width of every `Bytes<32>` ledger field in the Compact contracts. */
export const BYTES32_LENGTH = 32;

/** Encodes an ASCII token/asset symbol into a 32-byte, zero-padded array
 * matching Compact's `Bytes<32>` ledger field encoding. */
export function encodeSymbol(symbol: string): Uint8Array {
  const bytes = new Uint8Array(BYTES32_LENGTH);
  const encoded = new TextEncoder().encode(symbol);
  if (encoded.length > BYTES32_LENGTH) {
    // Slicing UTF-8 bytes blindly can split a multi-byte codepoint and
    // produce a symbol that decodes to a replacement character on-chain.
    throw new Error(`Symbol "${symbol}" does not fit in ${BYTES32_LENGTH} bytes.`);
  }
  bytes.set(encoded);
  return bytes;
}

/** Decodes a zero-padded 32-byte symbol back to a display string. */
export function decodeSymbol(bytes: Uint8Array): string {
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end--;
  return new TextDecoder().decode(bytes.slice(0, end));
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function isHex(value: string): boolean {
  const clean = stripHexPrefix(value);
  return clean.length > 0 && clean.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(clean);
}

export function stripHexPrefix(value: string): string {
  return value.startsWith("0x") || value.startsWith("0X") ? value.slice(2) : value;
}

/**
 * Decodes a hex string to bytes.
 *
 * The previous implementation accepted anything: an odd-length or
 * non-hex string produced an array of NaN-derived zero bytes rather than
 * an error, so a malformed contract address would be written to the
 * registry as silent garbage instead of failing loudly at the call site.
 */
export function fromHex(hex: string): Uint8Array {
  const clean = stripHexPrefix(hex);
  if (!isHex(clean)) {
    throw new Error(`Expected a hex string, received "${hex}".`);
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Decodes a contract address into the exact `Bytes<32>` the registry
 * contract expects. Anything that is not 32 bytes would be rejected by the
 * circuit anyway — catching it here produces an error naming the actual
 * problem instead of an opaque proving failure.
 */
export function contractAddressToBytes32(address: string): Uint8Array {
  const bytes = fromHex(address);
  if (bytes.length !== BYTES32_LENGTH) {
    throw new Error(
      `Contract address must be ${BYTES32_LENGTH} bytes, received ${bytes.length}. ` +
        `Address: ${address}`
    );
  }
  return bytes;
}

export function randomSalt(): Uint8Array {
  const salt = new Uint8Array(BYTES32_LENGTH);
  if (typeof crypto === "undefined" || !crypto.getRandomValues) {
    // A bid's salt is what keeps the commitment hiding. Math.random is not
    // a CSPRNG, so falling back to it would silently weaken exactly the
    // property this contract exists to provide.
    throw new Error("Secure randomness is unavailable — cannot generate a bid salt.");
  }
  crypto.getRandomValues(salt);
  return salt;
}
