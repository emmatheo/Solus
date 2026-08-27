# Contracts

Two real Compact contracts, both verified against Compact compiler v0.31.1
(`compact compile`, not `--skip-zk`, produces real proving/verifier keys —
this repo's committed artifacts were generated with `--skip-zk` since the
sandbox that built this scaffold couldn't reach Midnight's trusted-setup
key-generation service; see "Full compile" below for what changes with
real keys).

- `auction/src/auction.compact` — the sealed-bid auction: create → open →
  commitBid (sealed) → close → settle → verifyCommitment.
- `registry/src/registry.compact` — a discovery registry so the frontend
  can enumerate deployed auctions without a centralized backend.

## Prerequisites

```bash
curl --proto '=https' --tlsv1.2 -LsSf \
  https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
compact update   # installs and selects the latest compactc
```

## Compiling

```bash
npm run compile:contracts           # full compile — generates real ZK keys
npm run compile:contracts:skip-zk   # TypeScript output only, no keys (fast, for iterating on contract logic)
npm run sync:contracts              # copies output into src/generated/ and public/managed/
```

A full compile downloads trusted-setup parameters from Midnight's
key-generation service on first run and can take a while. `--skip-zk` is
what this scaffold currently ships with — it's enough to develop and
type-check against the generated TypeScript API, but proof generation
(and therefore real transactions) requires the full compile's keys.

## Deploying

You need a running Midnight network and proof server to deploy against —
either the [local devnet](https://docs.midnight.network/guides/midnight-local-network)
or Testnet/Preprod (see [docs.midnight.network/relnotes](https://docs.midnight.network/relnotes)
for current network status — Midnight has no mainnet yet).

1. Deploy the registry once, from a terminal (no browser needed):

   ```bash
   MIDNIGHT_SEED=<your hex seed> \
   NEXT_PUBLIC_MIDNIGHT_INDEXER=... \
   NEXT_PUBLIC_MIDNIGHT_INDEXER_WS=... \
   NEXT_PUBLIC_MIDNIGHT_PROOF_SERVER=... \
   NEXT_PUBLIC_MIDNIGHT_NODE=... \
   npm run deploy:registry
   ```

   This uses `@midnight-ntwrk/wallet`'s headless, seed-based wallet — not
   the browser DApp Connector the rest of the app uses — since a terminal
   has no injected `window.midnight`. See `scripts/deploy-registry.ts`.
   It prints the deployed contract address when done.
2. Put the resulting address in `NEXT_PUBLIC_REGISTRY_CONTRACT_ADDRESS`.
3. From then on, the `/create` page's "Lock Allocation & Launch Auction"
   deploys a new auction contract and registers it automatically.

## Known limitations

These are properties of the contracts as written. The app surfaces each of
them in the UI rather than presenting the auction as more trustless than it
is. All of them need a contract change plus a recompile — none can be fixed
in the frontend.

### 1. No access control on the lifecycle circuits (most severe)

`openAuction()`, `closeAuction()` and `settle()` assert only on `status`.
There is no owner field and no assertion about the caller, so **any wallet
can call any of them** on any deployed auction. In particular anyone can:

- close an auction early, cutting off further bidding; or
- call `settle()` with an arbitrary `clearingPrice`, which is the value the
  whole settlement is read from.

`settle()`'s only real constraint is `totalAllocated_ <= allocation`.

A fix means recording the deployer in the constructor and asserting against
it — Compact's own-public-key primitive — in all three circuits. That is a
contract change, so it is documented here rather than papered over in the
UI: `AuctionAdmin` states plainly that these calls are unrestricted.

### 2. `settle()` trusts its caller's arithmetic

Even with an owner check, `settle()` does not verify the clearing-price
computation inside a circuit. A fully trustless version would need the
operator to submit a ZK proof that the published clearing price and
allocation are the correct output of the uniform-price rule applied to
every committed bid. That's a meaningful circuit-design problem on its own,
and this scaffold calls it out explicitly rather than faking it.

### 3. `endTime` is not enforced

`commitBid()` checks `status == ACTIVE` and nothing else — it never compares
against `endTime`. An auction keeps accepting bids past its advertised
deadline until someone actually calls `closeAuction()`. The frontend labels
this state ("the scheduled window has elapsed") instead of implying the
auction closed itself.

### 4. No per-bidder allocation, and no token movement

The ledger records the clearing price and the total allocated, but nothing
per bidder — so a bidder's exact fill is not derivable from on-chain state,
only whether their bid cleared. The contract also never moves tokens;
settlement execution against the locked allocation is out of scope.
