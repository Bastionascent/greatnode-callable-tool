# Great Node — Callable Proof Tool (integration pack)

Great Node sells signed, reproducible proof: a small, dated,
block-pinned record of a fact that matters before money moves.
This repository is the public integration pack for the Great Node
**callable proof tool** — the buyer-side check a payment stack
calls *before* it lets a payment proceed.

Published by Bastion Ascent Group DAO LLC under the Great Node
name. Contact: compliance@greatnode.org

## What the tool does

`check_contract` answers, for a supported stablecoin contract:
who can freeze, mint, pause, or seize it — read from chain state
at a pinned block, under a multi-endpoint agreement rule, and
returned as a signed proof the buyer's own stack can verify.
A caller may demand a freshness bound (`max_block_age_blocks`)
or an exact block (`pinned_block`); a bound that cannot be
verified is refused, never silently passed.

Price: 0.02 USDC on Base per check, through the tool's own
x402-shaped payment flow. Supported targets today: USDC, USDT,
PYUSD on Ethereum; USDC on Base.

A second tool, `verify_nonce_attestation`, lets a buyer's stack
verify a Great Node receipt attestation without trusting the
server that issued it.

## Status (Dec 13, 2026 — stated plainly)

- The tool is built and tested. The remote MCP endpoint
  (Streamable HTTP) is being deployed at
  **https://verify.greatnode.org/mcp** as part of the v0.1.3
  promotion; until that deployment lands, the endpoint is not
  yet reachable and this pack is published ahead of it so
  integrators can prepare.
- Settlement is **off** (SETTLE_LIVE = 0) and stays off until a
  separate production-key ceremony. Nothing in this pack claims
  volume, uptime, or customers.
- The full tool specification, including every named gap in the
  current surface, is in [TOOL-SPEC.md](TOOL-SPEC.md). The gaps
  are part of the spec, not fine print.

## The standing rules every wiring must encode

1. **PASS-class or no payment.** Any refusal result from the
   check denies the payment. There is no "pay anyway" branch.
2. **Freshness is demanded, never assumed.** The policy demands
   a block-age bound on every call and requires the returned
   freshness summary to show the bound satisfied.
3. **payTo is never the asset contract.** A payment destination
   equal to the token contract of the asset being paid is a
   hard deny, always.
4. **payTo must match the listing.** The destination in the
   payment authorization must equal the payTo declared in the
   payment request being paid against.
5. **The proof must be in its window and on its chain.**
   Receipt validity (24h), chain, asset, and price must match
   the payment.
6. **Fail-closed.** Timeout, malformed response, missing field,
   tool unreachable — all deny. Absence of a verdict is a
   refusal, never a pass.

## Contents

- `TOOL-SPEC.md` — the tool surface: inputs, the signed proof
  shape, refusal shapes, freshness semantics, named gaps.
- `policies/agentcore/` — AWS Bedrock AgentCore Gateway wiring:
  the tool as an MCP target behind the Gateway, with a Cedar
  policy template enforcing the standing rules.
- `policies/vincent/` — a Lit/Vincent Policy package that runs
  the check inside the Lit TEE before a signature share is
  released — enforcement at signing time.
- `x402-hooks/INTEGRATION.md` — x402 resource-server SDK hook
  integration notes: the seller-side mirror of the same rules.
- `server.json` — the Official MCP Registry manifest for the
  remote endpoint (published to the registry once the endpoint
  is live).

Templates are labelled as templates. Where a mechanism detail
depends on a vendor console session, the file says so in place
rather than guessing.
