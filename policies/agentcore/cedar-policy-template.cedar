// Great Node pre-payment proof — Cedar policy template for
// AWS Bedrock AgentCore Gateway.
//
// TEMPLATE STATUS: this is an integration template, not a
// deployed policy. The AgentCore action names for the Payments
// tools and the mechanism by which a prior tool call's result is
// carried into a later call's policy evaluation (request context
// attributes vs. agent-framework state) must be confirmed in the
// AgentCore Policy documentation / console before use — they are
// placeholders here. The decision logic is the deliverable.
//
// The policy assumes the agent framework attaches the proof
// summary as context attributes on the payment call:
//   context.proof_verdict          "PASS" when check_contract
//                                  returned a signed proof
//   context.proof_bound_satisfied  freshness summary present
//                                  and bound satisfied
//   context.proof_block_age_blocks age of the proof's block
//   context.proof_chain_id         chain the proof covers
//   context.proof_valid_until      receipt validity deadline
//   context.pay_to                 destination of this payment
//   context.asset_contract         token contract of the asset
//   context.listing_pay_to         payTo declared by the listing
//   context.payment_chain_id       chain of this payment
//   context.now                    evaluation time
//
// Cedar's default is deny; these forbids only narrow it further.
// The buyer's own permit policies decide what is allowed at all.

// Rule 1 + 2: no payment without a fresh PASS-class proof attached.
forbid (
  principal,
  action == AgentCore::Action::"payments_execute",
  resource
)
unless {
  context.proof_verdict == "PASS" &&            // proof returned, no error
  context.proof_bound_satisfied == true &&      // freshness summary present
  context.proof_block_age_blocks <= 25          // buyer's bound (placeholder value)
};

// Rule 3: payTo is never the asset's own token contract.
forbid (
  principal,
  action == AgentCore::Action::"payments_execute",
  resource
)
when {
  context.pay_to == context.asset_contract      // e.g. paying USDC "to" USDC
};

// Rule 4 + 5: destination, chain, and window must match the listing
// and the proof that was bought for this payment.
forbid (
  principal,
  action == AgentCore::Action::"payments_execute",
  resource
)
unless {
  context.pay_to == context.listing_pay_to &&
  context.proof_chain_id == context.payment_chain_id &&
  context.proof_valid_until > context.now
};
