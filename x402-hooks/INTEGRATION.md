# Wiring C — x402 resource-server SDK hooks (integration notes)

The seller-side mirror of the buyer-side wirings. The abort-
capable lifecycle hooks live in the x402 **resource-server
SDK** — the seller's own stack. (Hosted facilitators expose no
such hooks; their extension point is a passive data bag.) A
resource server that wants proof-gated settlement installs a
hook that calls the Great Node proof tool and aborts settlement
on any refusal result.

Exact hook signatures vary per SDK language; confirm them in
your SDK's documentation. The hook names and abort shape below
are the reference SDK's.

## Hooks

| Hook | When it runs |
|---|---|
| `onBeforeVerify` | before the payment is verified |
| `onAfterVerify` | after verification, before settlement |
| `onBeforeSettle` | immediately before settlement |
| `onSettleFailure` | after a failed settlement |

A hook aborts the flow by returning:

```json
{ "abort": true, "reason": "<why>" }
```

## Integration shape

1. In `onBeforeSettle` (or `onAfterVerify`), extract from the
   payment: the destination (`payTo`), the asset contract, the
   network, and the listing's declared payTo.
2. Apply the standing rules (repository README) in order:
   - payTo equal to the asset token contract → abort.
   - payTo different from the listing's declared payTo → abort.
   - Call `check_contract` on the Great Node tool with a
     freshness bound (`max_block_age_blocks`). Any refusal
     result, timeout, or malformed response → abort
     (fail-closed).
   - Confirm the returned receipt matches this payment's chain,
     asset, price, and validity window, and was issued for this
     payTo. Any mismatch → abort.
3. Return nothing (or a non-abort result) to let settlement
   proceed.

## Notes

- The check costs 0.02 USDC through the tool's own x402-shaped
  flow; a replayed payment for the same check returns the same
  proof and is never charged twice.
- A check is a snapshot of one block: the proof is valid for
  24 hours from issue and says nothing about state after its
  block. Policies that need tighter freshness should demand a
  smaller block-age bound, not treat an old proof as current.
- The same rules protect a seller from settling against a
  hijacked or drifted destination; they do not custody funds
  and do not move money themselves.
