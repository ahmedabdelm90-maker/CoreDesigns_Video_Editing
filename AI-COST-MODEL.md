# AI-COST-MODEL

Phase 1 (OpenAI gpt-5-mini default) records **facts only**; no prices, credit allocations or plan limits are hardcoded.

- `ai_usage_log` stores provider-reported `input_tokens` / `output_tokens` per request (null if not reported).
- `est_cost_usd = (input × price_in + output × price_out) / 1,000,000`, using `ai_model_pricing` rows set by the platform owner. No row ⇒ cost is `null` ("not calculated"), never 0. Pricing must be copied from the provider's current price list by the owner.
- Phase 1 limit: `AI_DAILY_MESSAGE_LIMIT` messages/user/day (default 30, env-configurable, enforced in the Edge Function).
- Phase 4 (planned): credits = f(model, input/output tokens, feature) through admin-editable `credit_rules`; monthly/trial allocations and purchases are configuration; cost vs. credits margin reported in the admin dashboard.
