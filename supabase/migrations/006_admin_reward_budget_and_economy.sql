-- =============================================================================
-- Migration 006: Quỹ Thưởng có cầu dao tự ngắt & Điều hành Kinh tế Điểm (/admin)
-- =============================================================================

-- 1. Cấu hình Kinh tế Điểm & Quỹ Thưởng (bảng singleton 1 dòng id = 1)
CREATE TABLE IF NOT EXISTS public.reward_economy_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  monthly_budget_vnd INTEGER NOT NULL DEFAULT 200000 CHECK (monthly_budget_vnd >= 0),
  emergency_pause_cash_prizes BOOLEAN NOT NULL DEFAULT false,
  wheel_spin_cost INTEGER NOT NULL DEFAULT 50 CHECK (wheel_spin_cost >= 1),
  wheel_max_daily_spins INTEGER NOT NULL DEFAULT 2 CHECK (wheel_max_daily_spins >= 1),
  daily_checkin_points INTEGER NOT NULL DEFAULT 5 CHECK (daily_checkin_points >= 0),
  referral_signup_referrer_points INTEGER NOT NULL DEFAULT 30 CHECK (referral_signup_referrer_points >= 0),
  referral_signup_referred_points INTEGER NOT NULL DEFAULT 20 CHECK (referral_signup_referred_points >= 0),
  referral_active_bonus_points INTEGER NOT NULL DEFAULT 50 CHECK (referral_active_bonus_points >= 0),
  weekly_share_points INTEGER NOT NULL DEFAULT 10 CHECK (weekly_share_points >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.reward_economy_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. Nhật ký Admin cộng / trừ Điểm Ting cho người dùng
CREATE TABLE IF NOT EXISTS public.admin_point_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  admin_email TEXT NOT NULL,
  delta_points INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_point_adjustments_created
  ON public.admin_point_adjustments (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_point_adjustments_user
  ON public.admin_point_adjustments (user_id, created_at DESC);

-- =============================================================================
-- Row Level Security (RLS) & Grants
-- =============================================================================

ALTER TABLE public.reward_economy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_point_adjustments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reward_economy_settings_select_auth" ON public.reward_economy_settings;
CREATE POLICY "reward_economy_settings_select_auth"
  ON public.reward_economy_settings FOR SELECT
  TO authenticated
  USING (true);

GRANT SELECT ON public.reward_economy_settings TO authenticated;
GRANT ALL ON public.reward_economy_settings, public.admin_point_adjustments TO service_role;
