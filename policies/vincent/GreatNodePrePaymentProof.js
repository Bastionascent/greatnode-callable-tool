/**
 * GreatNodePrePaymentProof — a Vincent Policy (Lit Protocol).
 *
 * TEMPLATE STATUS: integration template, not a published Policy.
 * SDK call names are sketch-level and must be confirmed against
 * the Vincent / Lit Actions documentation before publishing;
 * the decision logic is the deliverable.
 *
 * Runs inside the Lit TEE before a PKP signature share is
 * released for a payment authorization. It calls the Great Node
 * callable proof tool and applies the standing rules:
 *   1. PASS-class proof or no signing.
 *   2. Freshness bound demanded on every check; the returned
 *      freshness summary must show the bound satisfied.
 *   3. payTo is never the asset's token contract.
 *   4. payTo must match the listing being paid.
 *   5. The proof receipt must match this payment's chain and
 *      still be inside its validity window, and must have been
 *      issued for this payTo.
 *   6. Fail-closed: any error, timeout, or malformed response
 *      denies. Absence of a verdict is a refusal, never a pass.
 *
 * Funding note: the check itself costs 0.02 USDC through the
 * tool's x402-shaped flow (unpaid call -> payment request ->
 * paid call). Who funds the check inside a Vincent app, and
 * whether a Policy may itself hold/spend, must be confirmed in
 * the Vincent documentation; PAYMENT_HEADER below is a
 * placeholder for however that funding is wired. The proof
 * logic does not depend on it.
 */

const PROOF_TOOL_URL = "https://verify.greatnode.org/mcp";
const MAX_BLOCK_AGE_BLOCKS = 25; // the user's consented bound
const PAYMENT_HEADER = "<x402 payment value for the check>";

async function evaluate({ payTo, assetContract, chainId,
                          contractAddress, listingPayTo }) {
  const deny = (reason) => ({ allow: false, reason });

  // Rule 3: payTo is never the asset contract itself.
  if (payTo.toLowerCase() === assetContract.toLowerCase())
    return deny("payTo is the asset token contract");

  // Rule 4: destination must match the listing being paid.
  if (payTo.toLowerCase() !== listingPayTo.toLowerCase())
    return deny("payTo does not match the listing");

  // Rules 1 + 2: demand a fresh proof from the callable tool.
  let proof;
  try {
    proof = await httpPost(PROOF_TOOL_URL, {
      jsonrpc: "2.0", method: "tools/call",
      params: { name: "check_contract",
                arguments: { chain_id: chainId,
                             contract_address: contractAddress,
                             max_block_age_blocks: MAX_BLOCK_AGE_BLOCKS,
                             payment: PAYMENT_HEADER } }
    });
  } catch (e) {
    return deny("proof tool unreachable"); // Rule 6
  }
  if (!proof || proof.error || !proof.record)
    return deny("no PASS-class proof: " + (proof?.error ?? "malformed"));
  if (!proof.freshness?.bound_satisfied)
    return deny("freshness bound not satisfied");

  // Rule 5: the receipt must match this payment's chain and window.
  if (proof.receipt.chain_id !== chainId)
    return deny("proof is for a different chain");
  if (Date.parse(proof.receipt.valid_until) < Date.now())
    return deny("proof past its validity window");
  if (proof.receipt.pay_to.toLowerCase() !== payTo.toLowerCase())
    return deny("proof was issued for a different payTo");

  return { allow: true };
}
