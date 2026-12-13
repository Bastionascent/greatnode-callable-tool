# Wiring A — AWS Bedrock AgentCore Gateway (MCP target)

The Great Node remote MCP server is registered as an MCP target
behind the buyer's AgentCore Gateway. AgentCore Policy (Cedar)
is evaluated at the Gateway on every tool call, so the agent's
flow becomes: `check_contract` (with the policy's freshness
bound) → payment tool, and the Cedar policy forbids the payment
tool unless the check's result satisfies the standing rules
(see the repository README).

Why the tool tier: any MCP tool behind the Gateway is callable
by the agent before a payment tool runs — no AWS partnership is
needed. (The separate guardrail-provider tier is a closed
launch set registered by AWS; there is no self-serve provider
registration. This pack targets the tool tier only.)

## Files

- `cedar-policy-template.cedar` — the policy template. Action
  names and the context-attribute mechanism are placeholders to
  confirm in the AgentCore console; the decision logic is final.

## To wire it

1. Deploy or point to the Great Node remote MCP endpoint
   (Streamable HTTP). Public endpoint:
   `https://verify.greatnode.org/mcp` (deployment in progress as
   of Dec 13, 2026 — see the repository README status section).
2. Register it as an MCP target in your AgentCore Gateway.
3. Attach the proof summary (verdict, freshness, chain, validity
   window) as context attributes on payment tool calls, per the
   header notes in the template.
4. Apply the Cedar template alongside your own permit policies.
   Everything not explicitly permitted stays denied.
