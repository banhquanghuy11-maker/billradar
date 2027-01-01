-- Lock reward payouts to Pro revenue with a strict monthly ceiling.
ALTER TABLE public.reward_economy_settings
  ADD COLUMN IF NOT EXISTS revenue_share_percent INTEGER NOT NULL DEFAULT 50
    CHECK (revenue_share_percent BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS seed_budget_vnd INTEGER NOT NULL DEFAULT 0
    CHECK (seed_budget_vnd >= 0),
  ADD COLUMN IF NOT EXISTS weekly_cap_vnd INTEGER NOT NULL DEFAULT 20000
    CHECK (weekly_cap_vnd >= 0);

ALTER TABLE public.reward_economy_settings
  ALTER COLUMN monthly_budget_vnd SET DEFAULT 50000;

UPDATE public.reward_economy_settings
SET monthly_budget_vnd = LEAST(monthly_budget_vnd, 50000);

ALTER TABLE public.reward_economy_settings
  DROP CONSTRAINT IF EXISTS reward_economy_settings_monthly_hard_cap_check,
  ADD CONSTRAINT reward_economy_settings_monthly_hard_cap_check
    CHECK (monthly_budget_vnd BETWEEN 0 AND 50000);
