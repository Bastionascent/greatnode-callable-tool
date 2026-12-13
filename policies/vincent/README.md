# Wiring B — Lit / Vincent Policy package

`GreatNodePrePaymentProof.js` is a Vincent Policy: a JavaScript
program evaluated inside the Lit TEE network before a PKP
(Programmable Key Pair) signature share is released. It calls
the Great Node proof tool over HTTP from inside the enclave and
denies signing unless the standing rules (repository README)
are satisfied. This is enforcement **at signing**, not advice —
the property that makes this surface decisive.

Publishing a Policy requires no Lit partnership.

## Files

- `GreatNodePrePaymentProof.js` — the Policy. Template status:
  SDK call names are sketch-level and the check-funding model
  (who pays the 0.02 USDC check inside a Vincent app) must be
  confirmed in the Vincent documentation before publishing.
  The decision logic is final.

## To publish (operator steps)

1. Confirm the Vincent Policy SDK surface and the check-funding
   model in the Vincent documentation / console.
2. Adapt the placeholders marked in the file header
   (`PROOF_TOOL_URL`, `PAYMENT_HEADER` wiring).
3. Publish the Policy through the Vincent dashboard / registry
   under your own Vincent account, so it appears in Vincent's
   discovery surface for app developers to consent to.
