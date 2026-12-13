# TOOL-SPEC — the callable proof tool surface (Dec 13, 2026)

What a buyer-side gateway (AgentCore Gateway, a Vincent Policy, an
x402 client hook) calls BEFORE it lets a payment proceed. Every field
below is grounded in what the dev tree returns today
(the Great Node proof server).
Anything the dev server does **not** return today is named as a GAP,
in place — never papered over with a designed field.

Transport today: MCP over stdio (`mcp_server.py`, protocol
2024-11-05) and MCP Streamable HTTP (`mcp_remote.py`, protocol
2025-03-26, `POST /mcp`, session via `Mcp-Session-Id`). Both delegate
to the same core — there is no second verification implementation.
Price: 0.02 USDC on Base per check, paid through the tool's own
x402-shaped flow (call unpaid → payment request → call again with
`payment`). Door B alternative: a prepaid API key charged one credit
per call when an ApiKeyStore is installed on the remote door.
Settlement is off (SETTLE_LIVE = 0) and stays off until a separate production-key ceremony; the remote endpoint deployment is in progress — see the README status section.

---

## Tool 1 — `check_contract` (EXISTS, both MCP doors)

The coin control-state check: who can freeze, mint, pause, or seize
a supported stablecoin contract.

### Input

| Field | Type | Required | Grounding |
|---|---|---|---|
| `chain_id` | integer | yes | 1 (Ethereum) or 8453 (Base); anything else fails target validation |
| `contract_address` | string | yes | Must be one of the four supported targets below — an unsupported target is refused BEFORE any payment is asked for |
| `payment` | string | no | The X-Payment value from a settled 0.02 USDC payment on Base. Omit → the payment request comes back |
| `max_block_age_blocks` | integer ≥ 0 | no | **Remote door only** (added Dec 13, 2026). Freshness bound — see Freshness semantics |
| `pinned_block` | integer ≥ 0 | no | **Remote door only** (added Dec 13, 2026). Demand the proof be built from exactly this block |

Supported targets (config.SUPPORTED_TARGETS, exhaustive today):
USDC / USDT / PYUSD on Ethereum (chain 1), USDC on Base (chain 8453).

### Output — the signed proof (one JSON text block)

```
{
  "proof_id":  "proof-<16 hex>",            // the receipt id
  "record": {                                // the signed record
    "contract_address": "0x…",
    "chain_id": 1 | 8453,
    "implementation": "0x…" | null,
    "proxy_pattern": "…",
    "function_checks": [ { "function", "selector", "category",
                           "callable_by", "access_control",
                           "inference", "risk_notes" } ],
    "checked_at": "<ISO-8601 UTC>",
    "block_number": <int>,                   // the block the read was stamped with
    "block_time": "<ISO-8601 UTC>",
    "evidence_hash": { "eip1186_storage_hash": "0x…",
                       "block_number": <int> },
    "recheck_due": "<ISO-8601 UTC>",         // checked_at + 24h
    "version": <int>,                        // per-target version chain
    "authority_id": "…",
    "prev_proof_hash": "0x…" | null,
    "environment": "…", "key_id": "…",       // pilot envelope, signed
    "terms": { "non_custodial": true, "liability_cap_usdc": "0.02", … },
    "signature": "0x…"
  },
  "receipt": {
    "price_usdc": "0.02", "chain_id": 8453, "asset": "<USDC Base>",
    "pay_to": "<config payTo>", "payer": "0x…",
    "payment_ref": "…", "tx_hash": "<settlement tx>",
    "finality": "…", "issued_at": "…", "valid_until": "<= recheck_due>",
    "verify_url": "/v1/proofs/<proof_id>",
    "stapled_proofs": [],                    // reserved slot, EMPTY today
    "non_collusion_root": null               // reserved slot, null today
  },
  "proof_hash": "0x…",
  "freshness": { … }                         // ONLY when a bound was demanded
                                             // and satisfied — see below
}
```

**Verdict class.** The coin proof carries **no single verdict
string** today: the verdict IS the signed record — the per-function
`function_checks` list with categories, from which the caller's
policy derives its class. For gateway policy use, the pack's
normalization (a mapping over existing fields, not a new server
field) is:

- **PASS-class** — a proof was returned (the flow refuses, rather
  than returning a "bad" proof, on every adverse finding).
- **REFUSE-class** — any error result below; a paid refusal also
  carries `refund_owed: true` and a signed `stop_receipt`.
- The Safe-verifier plane (`verify_safe.py`, a separate read-only
  surface, not this tool) does emit a one-word verdict —
  `PASS` / `EXPOSURE` / `EXPOSURE_KNOWN_VENDOR_PROXY` / `REJECT` —
  and the wallet record emits `clean: true|false`. A single unified
  verdict field across all three surfaces does not exist today:
  **GAP-TOOL-1**.

**Quorum evidence summary.** The coin proof carries the EIP-1186
storage hash at the read's block (`evidence_hash`) — a buyer can pin
the read to that block and re-verify it. It does **NOT** carry how
many independent endpoints agreed. The quorum itself is real (the
live reader's tip and state proofs are held to a 2-of-N agreement
standard, Dec 13, 2026), and the Safe-verifier receipt does carry
`quorum: {method, agreeing_rpcs, k, n}` — but the MCP coin proof
does not surface k/n or the agreeing endpoints: **GAP-TOOL-2**.

**Explicit NOT_CHECKED fields.** What the proof itself declares as
not checked today: `receipt.stapled_proofs` (empty — no stapled
external proofs ride along) and `receipt.non_collusion_root` (null).
The Safe-verifier envelope additionally reserves `merkle_leaf_hash`,
`agent_identity`, and `control_state` as explicit nulls. What the
MCP coin proof does **not** carry: a machine-readable list of the
sub-checks that did not run in this call (e.g. the governance radar
is skipped when no live reader is attached; the server log says so,
the returned proof does not enumerate it): **GAP-TOOL-3**. The house
refusal vocabulary for "not checked" exists elsewhere in the tree
(the cartridge two-axis shape: `receipt_status: "NOT_CHECKED"` with
`class: null`) but is not emitted by this tool.

### Refusal / error shapes

All refusals are MCP tool results with `isError: true` and one JSON
text block `{error, message, …}`:

| `error` | When | Paid? |
|---|---|---|
| `bad_request` | malformed arguments, incl. a malformed freshness bound (refused before the tool runs, before any Door B charge) | no |
| `unsupported_target` | target not one of the four supported coins | no |
| `ledger_damaged` | the shared log's fingerprint chain is broken | no |
| `signing_halted` | a Watcher halt is latched on this coin | no (refund-owed + Stop Receipt if a payment was attached) |
| `payment_required` | no/invalid payment — the result body is the x402 payment request (payTo, asset, amount, network) | — |
| `chain_unavailable` | the chain read failed after payment | refund-owed + Stop Receipt |
| `data_stale` | the cached read is past the freshness window | refund-owed + Stop Receipt |
| `census_mismatch` | the read disagrees with the census for the coin | refund-owed + Stop Receipt |
| `logic_contract_changed` | the implementation drifted from the track record | refund-owed + Stop Receipt |
| `delegation_found` | a wallet behind the coin carries hidden code (EIP-7702 delegation) | refund-owed + Stop Receipt |
| `settlement_failed` | the payment could not settle after signing; the signed proof is discarded, never returned | refund-owed + Stop Receipt |
| `door_b_refused` | Door B key missing/unknown/exhausted (remote door, when gated) | no |
| `proof_too_old` | **freshness bound**: proof block age > `max_block_age_blocks`; carries `chain_tip`, `block_age_blocks`, `demanded`, `proof_block` | see note |
| `proof_block_mismatch` | **freshness bound**: proof block ≠ `pinned_block` | see note |
| `freshness_unverifiable` | **freshness bound** demanded but not checkable (proof carries no block number / tip unreadable / proof ahead of the visible tip) — fail-closed, never a silent pass | see note |

Note on the three freshness refusals: they are issued by the remote
wrapper AFTER the core returns its proof, which in the live flow is
after the core's settle step. The buyer is never charged twice (a
replayed payment returns the original proof), but a freshness
refusal does not itself refund — the honest production shape is to
negotiate the bound at the payment-request stage. **GAP-FRESH-2**
(below).

Idempotency: a payment that already bought a proof returns that
SAME proof — never a second charge, never a second proof.

---

## Tool 2 — `check_wallet` (HTTP door ONLY today — GAP)

The Clean-Wallet Proof exists as `POST /v1/proof/wallet` in
`server.py`. It is **not exposed on either MCP door today**:
**GAP-TOOL-4**. The gateway surface below is the HTTP shape, stated
so the wiring docs can target it; exposing it as an MCP tool beside
`check_contract` is a small dev build, not yet done.

### Input

| Field | Type | Required |
|---|---|---|
| `wallet_address` | string (0x address) | yes |
| `chain_id` | integer, 1 or 8453 | yes |
| `expected_modules` | array of addresses | no — modules the buyer expects on a Safe wallet |
| `expected_guard` | address | no — the guard the buyer expects |
| payment | X-Payment header (HTTP) | yes — 402 challenge first, before any validation |

### Output — the signed wallet proof

Same envelope as Tool 1 (`proof_id`, `record`, `receipt`,
`proof_hash`). The record carries: `kind: "clean_wallet_proof"`,
`wallet_address`, `chain_id`, `checked_at`, `recheck_due` (+24h),
`version`, `prev_proof_hash`, `clean` (true/false), `delegation`
(null or `{delegate}`), `safe` (Safe state or null), `findings`
(list of plain-language strings), `block_number` (when the read
knows it), and the scope stamps `scope:
"historical_block_state_only"` and `clean_at_block_only: true` —
the proof is a snapshot of one block, never a promise about the
future. A dirty wallet (delegation present, or a module/guard the
buyer did not expect) is a completed check, not a failed one: the
payment settles and the signed Stop Receipt is the answer, returned
with the proof shape. A wallet that could not be read at all
(`checked: false` in the core) is refused `chain_unavailable`,
refund-owed — a dead wire is never sold as a clean wallet.

Freshness: the wallet read rides a ≤2-block cache — a check is
re-used only while the chain has moved at most 2 blocks since it.
The `max_block_age_blocks` / `pinned_block` parameters do NOT exist
on this surface yet (they ride with GAP-TOOL-4).

---

## Tool 3 — `verify_nonce_attestation` (EXISTS, remote door)

The buyer-side mirror: verify a cached-receipt attestation without
trusting the server that issued it.

Input: `envelope` (object), `attestation` (object),
`buyer_tx_nonce` (string), optional `public_key_hex` (pinned issuer
key). Output: `{ok: true}` only when the counter-signature,
freshness, and nonce binding all check out; otherwise `{ok: false,
reasons: [...]}` as an error result. A replay against a different
nonce is refused — this is the tool that makes a pre-payment proof
checkable by the buyer's own stack after the fact.

---

## Freshness semantics (the proof-of-freshness hook)

Three layers exist today; only the third is caller-demanded.

1. **Read freshness (server-side, always on).** Chain reads ride a
   shared cache stamped with its block number. A read past the
   freshness window refuses the sale (`data_stale`, refund-owed)
   rather than signing from stale data.
2. **Proof lifetime (always on).** A proof is valid 24 hours from
   `checked_at` (`recheck_due` / receipt `valid_until`); the
   verifier rejects a proof past its window.
3. **Caller-demanded block bound (remote MCP door, Dec 13, 2026).**
   The blind-spot research's distinction applies: layers 1–2 are
   producer-side policy; this layer is the caller setting the terms
   — "state no older than N blocks" — at call time.
   - `max_block_age_blocks: N` — after the core returns a proof, the
     wrapper reads the current tip from the same reader the core
     uses (quorum-agreed on the live reader) and computes
     `age = tip − record.block_number`. `age ≤ N` → the proof is
     returned with an unsigned `freshness` summary
     `{chain_tip, proof_block, block_age_blocks, bound_satisfied:
     true}` — unsigned because the arithmetic is reproducible by any
     caller from the signed `block_number` and any tip source.
     `age > N` → `proof_too_old` refusal.
   - `pinned_block: B` — the proof's block must equal B exactly,
     else `proof_block_mismatch`.
   - Fail-closed: if the proof carries no block number, the tip
     cannot be read, or the proof is ahead of the visible tip, the
     answer is `freshness_unverifiable` — a demanded bound NEVER
     passes silently (Lesson 12).
   - Bounds bind proofs only: an unpaid call still returns the bare
     payment request (there is no state claim to bind yet); the
     bound applies on the paid call that returns the proof.
   - Malformed bounds (non-integer, negative, boolean) are
     `bad_request` before the tool runs and before any Door B
     credit is charged.

### Named gaps (freshness)

- **GAP-FRESH-1** — No two-source agreement field. The blind-spot
  research's freshness product shape is one envelope carrying
  source A value, source B value, deviation, block, and age. The
  quorum exists inside the live reader, but no A-vs-B deviation is
  computed or returned by any surface today (see GAP-TOOL-2).
- **GAP-FRESH-2** — Bounds are enforced on the returned proof,
  after the core's settle step; they are not negotiated at the
  payment-request stage. A production wiring should carry the bound
  in the first (unpaid) call and have the payment request echo it.
- **GAP-FRESH-3** — The stdio MCP door's `check_contract`
  definition does not carry the two bound parameters; only the
  remote door's does. One surface until promotion unifies them.
- **GAP-FRESH-4** — In dev/sample mode the reader cannot report a
  chain tip, so every bound-demanding call correctly refuses
  `freshness_unverifiable`. The bound only bites with the live
  reader attached (C_HOSTED_CHECK_LIVE=1) — by design, but it means
  the satisfied-path is exercised in tests through a stubbed tip
  (test_mcp_freshness.py), not against a live chain from this door.

### Tests

- `test_mcp_freshness.py` — **17/17** (Dec 13, 2026): schema
  exposure, stdio definition unchanged, no-bound pass-through,
  satisfied bound with true age, `proof_too_old`, pinned match and
  mismatch, all three fail-closed shapes, payment-request
  pass-through, malformed bounds refused before the core runs.
- `test_mcp_remote.py` — **17/17** (unchanged by this build).
- `test_mcp.py` (stdio door) — **26/26** (unchanged).
