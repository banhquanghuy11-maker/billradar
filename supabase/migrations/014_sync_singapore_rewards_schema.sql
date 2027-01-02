-- =============================================================================
-- Migration 014: Đồng bộ toàn bộ schema Quỹ thưởng & Vòng quay Supabase Singapore
-- Đặc tính: 100% IDEMPOTENT (chạy lại nhiều lần không lỗi)
-- Khớp chính xác tên cột thực tế trên Supabase Singapore:
--   - profiles: khóa người dùng là `id` (KHÔNG có `user_id`)
--   - admin_point_adjustments: `target_user_id` (KHÔNG có `user_id`)
--   - referral_events: `referrer_id`, `referred_user_id` (KHÔNG có `user_id`)
--   - referrals: `referrer_id`, `referred_id` (KHÔNG có `user_id`)
--   - wheel_prizes: `stock_month` NOT NULL (đặt DEFAULT + truyền tường minh YYYY-MM),
--     ghi đủ cả cột chuẩn lẫn cột Singapore (`label`, `short_label`, `prize_type`,
--     `value_amount`, `color_hex`, `requires_payout`, `is_active`, `sort_order`)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. public.profiles (khóa chính là `id`, KHÔNG có `user_id`)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ting_coins INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS streak_freezes INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excel_export_credits INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mascot_xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mascot_stage INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_share_reward_date DATE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_referral_code_unique
  ON public.profiles (referral_code)
  WHERE referral_code IS NOT NULL;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.profiles TO service_role;
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;

-- -----------------------------------------------------------------------------
-- 1. public.reward_economy_settings
-- -----------------------------------------------------------------------------
ALTER TABLE public.reward_economy_settings
  ADD COLUMN IF NOT EXISTS wheel_spin_cost INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS wheel_max_daily_spins INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS daily_checkin_points INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS referral_signup_referrer_points INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS referral_signup_referred_points INTEGER NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS referral_active_bonus_points INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS weekly_share_points INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS revenue_share_percent INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS seed_budget_vnd INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weekly_cap_vnd INTEGER NOT NULL DEFAULT 20000,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_economy_settings' AND column_name = 'spin_cost_points'
  ) THEN
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN spin_cost_points SET DEFAULT 50';
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN spin_cost_points DROP NOT NULL';
    EXECUTE 'UPDATE public.reward_economy_settings SET wheel_spin_cost = GREATEST(0, COALESCE(spin_cost_points, wheel_spin_cost, 50))';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_economy_settings' AND column_name = 'daily_spin_limit'
  ) THEN
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN daily_spin_limit SET DEFAULT 2';
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN daily_spin_limit DROP NOT NULL';
    EXECUTE 'UPDATE public.reward_economy_settings SET wheel_max_daily_spins = GREATEST(1, COALESCE(daily_spin_limit, wheel_max_daily_spins, 2))';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_economy_settings' AND column_name = 'referral_signup_points'
  ) THEN
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN referral_signup_points SET DEFAULT 30';
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN referral_signup_points DROP NOT NULL';
    EXECUTE 'UPDATE public.reward_economy_settings SET referral_signup_referrer_points = COALESCE(referral_signup_points, referral_signup_referrer_points, 30), referral_signup_referred_points = COALESCE(referral_signup_referred_points, referral_signup_points, 20)';
  END IF;
END $$;

UPDATE public.reward_economy_settings
SET monthly_budget_vnd = LEAST(GREATEST(COALESCE(monthly_budget_vnd, 50000), 0), 50000);

INSERT INTO public.reward_economy_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.reward_economy_settings
  DROP CONSTRAINT IF EXISTS reward_economy_settings_monthly_hard_cap_check,
  ADD CONSTRAINT reward_economy_settings_monthly_hard_cap_check
    CHECK (monthly_budget_vnd BETWEEN 0 AND 50000);

-- -----------------------------------------------------------------------------
-- 2. public.wheel_prizes (stock_month NOT NULL + đồng bộ đủ cả cột chuẩn & Singapore)
-- -----------------------------------------------------------------------------
ALTER TABLE public.wheel_prizes
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS name TEXT,
  ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS short_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS emoji TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS color TEXT NOT NULL DEFAULT '#10B981',
  ADD COLUMN IF NOT EXISTS color_hex TEXT NOT NULL DEFAULT '#10B981',
  ADD COLUMN IF NOT EXISTS reward_type TEXT,
  ADD COLUMN IF NOT EXISTS prize_type TEXT NOT NULL DEFAULT 'points',
  ADD COLUMN IF NOT EXISTS reward_value INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS value_amount INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS requires_payout BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS monthly_limit INTEGER,
  ADD COLUMN IF NOT EXISTS remaining_stock INTEGER,
  ADD COLUMN IF NOT EXISTS stock_month TEXT,
  ADD COLUMN IF NOT EXISTS min_active_days INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.wheel_prizes
  ALTER COLUMN stock_month SET DEFAULT to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'),
  ALTER COLUMN monthly_limit DROP NOT NULL,
  ALTER COLUMN remaining_stock DROP NOT NULL;

UPDATE public.wheel_prizes
SET id = COALESCE(id, gen_random_uuid()),
    stock_month = COALESCE(NULLIF(stock_month, ''), to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM')),
    name = COALESCE(NULLIF(name, ''), NULLIF(label, ''), NULLIF(short_label, ''), code),
    label = COALESCE(NULLIF(label, ''), NULLIF(name, ''), NULLIF(short_label, ''), code),
    color = COALESCE(NULLIF(color, ''), NULLIF(color_hex, ''), '#10B981'),
    color_hex = COALESCE(NULLIF(color_hex, ''), NULLIF(color, ''), '#10B981'),
    reward_type = COALESCE(NULLIF(reward_type, ''), NULLIF(prize_type, ''), 'points'),
    reward_value = CASE WHEN COALESCE(reward_value, 0) > 0 THEN reward_value ELSE COALESCE(value_amount, 0) END;

ALTER TABLE public.wheel_prizes
  ALTER COLUMN id SET NOT NULL,
  ALTER COLUMN name SET DEFAULT '',
  ALTER COLUMN name SET NOT NULL,
  ALTER COLUMN reward_type SET DEFAULT 'points',
  ALTER COLUMN reward_type SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_wheel_prizes_code_unique
  ON public.wheel_prizes (code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wheel_prizes_id_unique
  ON public.wheel_prizes (id);

-- Gỡ mọi CHECK constraint cũ trên reward_type / prize_type (để cho phép 'miss')
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'wheel_prizes'
      AND c.contype = 'c'
      AND (
        pg_get_constraintdef(c.oid) ILIKE '%reward_type%'
        OR pg_get_constraintdef(c.oid) ILIKE '%prize_type%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.wheel_prizes DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

-- Chuẩn hóa giá trị loại thưởng cũ trước khi gắn lại CHECK constraint
UPDATE public.wheel_prizes
SET reward_type = CASE
  WHEN reward_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points', 'miss') THEN reward_type
  WHEN reward_type ILIKE '%cash%' OR reward_type ILIKE '%bank%' THEN 'cash_bank'
  WHEN reward_type ILIKE '%card%' OR reward_type ILIKE '%phone%' THEN 'phone_card'
  WHEN reward_type ILIKE '%pro%' THEN 'pro_days'
  WHEN reward_type ILIKE '%shield%' OR reward_type ILIKE '%freeze%' THEN 'shield'
  WHEN reward_type ILIKE '%miss%' OR reward_type ILIKE '%none%' OR reward_type ILIKE '%luck%' THEN 'miss'
  ELSE 'points'
END;

UPDATE public.wheel_prizes
SET prize_type = reward_type;

ALTER TABLE public.wheel_prizes
  ADD CONSTRAINT wheel_prizes_reward_type_check
  CHECK (reward_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points', 'miss'));

ALTER TABLE public.wheel_prizes
  ADD CONSTRAINT wheel_prizes_prize_type_check
  CHECK (prize_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points', 'miss'));

-- Tắt các mã cũ không thuộc bộ 8 ô mới
UPDATE public.wheel_prizes
SET is_active = false,
    updated_at = now()
WHERE code NOT IN (
  'miss_1', 'points_15', 'shield_1x', 'pro_7d',
  'miss_2', 'points_30', 'pro_30d', 'cash_20k'
);

-- Đồng bộ đủ 8 ô mới (truyền tường minh stock_month YYYY-MM + ghi đủ cả cột chuẩn lẫn cột Singapore)
INSERT INTO public.wheel_prizes (
  code,
  name,
  label,
  short_label,
  emoji,
  color,
  color_hex,
  reward_type,
  prize_type,
  reward_value,
  value_amount,
  requires_payout,
  weight,
  monthly_limit,
  remaining_stock,
  stock_month,
  min_active_days,
  sort_order,
  is_active
) VALUES
  ('miss_1',    'Chúc may mắn',       'Chúc may mắn',       'May mắn',     '', '#F5F2EA', '#F5F2EA', 'miss',      'miss',      0,     0,     false, 26, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 1, true),
  ('points_15', '+15 Điểm Ting',      '+15 Điểm Ting',      '+15 điểm',    '', '#10B981', '#10B981', 'points',    'points',    15,    15,    false, 22, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 2, true),
  ('shield_1x', 'Khiên giữ chuỗi',    'Khiên giữ chuỗi',    'Khiên x1',    '', '#14B8A6', '#14B8A6', 'shield',    'shield',    1,     1,     false, 14, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 3, true),
  ('pro_7d',    'TingVí Pro 7 ngày',  'TingVí Pro 7 ngày',  'Pro 7 ngày',  '', '#312E81', '#312E81', 'pro_days',  'pro_days',  7,     7,     false, 10, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 4, true),
  ('miss_2',    'Lần sau nhé',        'Lần sau nhé',        'Lần sau',     '', '#EAE5D9', '#EAE5D9', 'miss',      'miss',      0,     0,     false, 20, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 5, true),
  ('points_30', '+30 Điểm Ting',      '+30 Điểm Ting',      '+30 điểm',    '', '#0F766E', '#0F766E', 'points',    'points',    30,    30,    false, 12, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 6, true),
  ('pro_30d',   'TingVí Pro 1 tháng', 'TingVí Pro 1 tháng', 'Pro 1 tháng', '', '#1E293B', '#1E293B', 'pro_days',  'pro_days',  30,    30,    false, 4,  NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 7, true),
  ('cash_20k',  'Lì xì 20.000đ',      'Lì xì 20.000đ',      'Lì xì 20K',   '', '#D97706', '#D97706', 'cash_bank', 'cash_bank', 20000, 20000, true,  2,  2,    2,    to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 7, 8, true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  label = EXCLUDED.label,
  short_label = EXCLUDED.short_label,
  color = EXCLUDED.color,
  color_hex = EXCLUDED.color_hex,
  reward_type = EXCLUDED.reward_type,
  prize_type = EXCLUDED.prize_type,
  reward_value = EXCLUDED.reward_value,
  value_amount = EXCLUDED.value_amount,
  requires_payout = EXCLUDED.requires_payout,
  weight = EXCLUDED.weight,
  monthly_limit = EXCLUDED.monthly_limit,
  remaining_stock = CASE
    WHEN EXCLUDED.monthly_limit IS NULL THEN NULL
    WHEN public.wheel_prizes.stock_month = EXCLUDED.stock_month
      AND public.wheel_prizes.remaining_stock IS NOT NULL
      THEN LEAST(public.wheel_prizes.remaining_stock, EXCLUDED.monthly_limit)
    ELSE EXCLUDED.remaining_stock
  END,
  stock_month = EXCLUDED.stock_month,
  min_active_days = EXCLUDED.min_active_days,
  sort_order = EXCLUDED.sort_order,
  is_active = true,
  updated_at = now();

-- -----------------------------------------------------------------------------
-- 3. public.wheel_spins (có sẵn user_id, prize_label, points_spent)
-- -----------------------------------------------------------------------------
ALTER TABLE public.wheel_spins
  ADD COLUMN IF NOT EXISTS prize_id UUID,
  ADD COLUMN IF NOT EXISTS prize_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS prize_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reward_type TEXT NOT NULL DEFAULT 'points',
  ADD COLUMN IF NOT EXISTS reward_value INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_points INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS points_spent INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS requires_payout BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.wheel_spins
  ALTER COLUMN prize_label SET DEFAULT '',
  ALTER COLUMN prize_label DROP NOT NULL,
  ALTER COLUMN points_spent SET DEFAULT 50,
  ALTER COLUMN points_spent DROP NOT NULL;

UPDATE public.wheel_spins
SET prize_name = COALESCE(NULLIF(prize_name, ''), NULLIF(prize_label, ''), prize_code),
    prize_label = COALESCE(NULLIF(prize_label, ''), NULLIF(prize_name, ''), prize_code),
    cost_points = COALESCE(cost_points, points_spent, 50),
    points_spent = COALESCE(points_spent, cost_points, 50);

UPDATE public.wheel_spins ws
SET prize_id = COALESCE(ws.prize_id, wp.id),
    prize_name = COALESCE(NULLIF(ws.prize_name, ''), wp.name, ws.prize_code),
    prize_label = COALESCE(NULLIF(ws.prize_label, ''), wp.label, wp.name, ws.prize_code),
    reward_type = COALESCE(NULLIF(ws.reward_type, ''), wp.reward_type, 'points'),
    reward_value = CASE WHEN ws.reward_value > 0 THEN ws.reward_value ELSE COALESCE(wp.reward_value, 0) END,
    requires_payout = CASE
      WHEN ws.requires_payout THEN true
      ELSE (wp.reward_type IN ('cash_bank', 'phone_card'))
    END
FROM public.wheel_prizes wp
WHERE wp.code = ws.prize_code;

CREATE INDEX IF NOT EXISTS idx_wheel_spins_user_date
  ON public.wheel_spins (user_id, spin_date DESC);

-- -----------------------------------------------------------------------------
-- 4. public.reward_payout_requests (có sẵn user_id, amount_vnd, payout_method, ...)
-- -----------------------------------------------------------------------------
ALTER TABLE public.reward_payout_requests
  ADD COLUMN IF NOT EXISTS prize_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS prize_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payout_type TEXT NOT NULL DEFAULT 'bank',
  ADD COLUMN IF NOT EXISTS payout_method TEXT NOT NULL DEFAULT 'bank',
  ADD COLUMN IF NOT EXISTS amount INTEGER NOT NULL DEFAULT 20000,
  ADD COLUMN IF NOT EXISTS amount_vnd INTEGER NOT NULL DEFAULT 20000,
  ADD COLUMN IF NOT EXISTS bank_bin TEXT,
  ADD COLUMN IF NOT EXISTS bank_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_no TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_name TEXT,
  ADD COLUMN IF NOT EXISTS telco TEXT,
  ADD COLUMN IF NOT EXISTS points_refunded BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Gỡ CHECK constraint cũ trên payout_method nếu khác chuẩn ('bank' / 'phone_card')
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'reward_payout_requests'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%payout_method%'
  LOOP
    EXECUTE format('ALTER TABLE public.reward_payout_requests DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.reward_payout_requests
  ALTER COLUMN prize_label SET DEFAULT '',
  ALTER COLUMN prize_label DROP NOT NULL,
  ALTER COLUMN amount_vnd SET DEFAULT 20000,
  ALTER COLUMN amount_vnd DROP NOT NULL,
  ALTER COLUMN payout_method SET DEFAULT 'bank',
  ALTER COLUMN payout_method DROP NOT NULL;

UPDATE public.reward_payout_requests
SET prize_name = COALESCE(NULLIF(prize_name, ''), NULLIF(prize_label, ''), prize_code),
    prize_label = COALESCE(NULLIF(prize_label, ''), NULLIF(prize_name, ''), prize_code),
    amount = COALESCE(amount, amount_vnd, 20000),
    amount_vnd = COALESCE(amount_vnd, amount, 20000),
    payout_type = CASE
      WHEN COALESCE(payout_type, payout_method, 'bank') IN ('phone_card', 'card') THEN 'phone_card'
      ELSE 'bank'
    END;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_payout_requests' AND column_name = 'bank_code'
  ) THEN
    EXECUTE 'UPDATE public.reward_payout_requests SET bank_bin = COALESCE(bank_bin, bank_code) WHERE bank_code IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_payout_requests' AND column_name = 'bank_account'
  ) THEN
    EXECUTE 'UPDATE public.reward_payout_requests SET bank_account_no = COALESCE(bank_account_no, bank_account) WHERE bank_account IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_payout_requests' AND column_name = 'carrier'
  ) THEN
    EXECUTE 'UPDATE public.reward_payout_requests SET telco = COALESCE(telco, carrier) WHERE carrier IS NOT NULL';
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 5. public.reward_redemptions (lịch sử Đổi quà)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_code TEXT NOT NULL,
  points_spent INTEGER NOT NULL CHECK (points_spent >= 0),
  reward_label TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_redemptions_user_created
  ON public.reward_redemptions (user_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 6. public.admin_point_adjustments (dùng đúng `target_user_id`, KHÔNG dùng `user_id`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_point_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  admin_email TEXT NOT NULL DEFAULT 'admin',
  delta_points INTEGER NOT NULL DEFAULT 0,
  balance_before INTEGER NOT NULL DEFAULT 0,
  balance_after INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_point_adjustments
  ADD COLUMN IF NOT EXISTS target_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS admin_email TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS delta_points INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS balance_before INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS balance_after INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'admin_point_adjustments' AND column_name = 'user_id'
  ) THEN
    EXECUTE 'ALTER TABLE public.admin_point_adjustments ALTER COLUMN user_id DROP NOT NULL';
    EXECUTE 'UPDATE public.admin_point_adjustments SET target_user_id = COALESCE(target_user_id, user_id)';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_admin_point_adjustments_created
  ON public.admin_point_adjustments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_point_adjustments_target_user
  ON public.admin_point_adjustments (target_user_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. public.referral_events (`referrer_id`, `referred_user_id`) & public.referrals (`referrer_id`, `referred_id`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL DEFAULT '',
  referrer_signup_points INTEGER NOT NULL DEFAULT 30,
  referred_signup_points INTEGER NOT NULL DEFAULT 20,
  active_bonus_points INTEGER NOT NULL DEFAULT 50,
  active_bonus_awarded BOOLEAN NOT NULL DEFAULT false,
  active_bonus_awarded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_events
  ADD COLUMN IF NOT EXISTS referrer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS referred_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS referral_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS referrer_signup_points INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS referred_signup_points INTEGER NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS active_bonus_points INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS active_bonus_awarded BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS active_bonus_awarded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'referral_events' AND column_name = 'referred_id'
  ) THEN
    EXECUTE 'ALTER TABLE public.referral_events ALTER COLUMN referred_id DROP NOT NULL';
    EXECUTE 'UPDATE public.referral_events SET referred_user_id = COALESCE(referred_user_id, referred_id)';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_referral_events_referrer
  ON public.referral_events (referrer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_events_referred_user
  ON public.referral_events (referred_user_id);

CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_coins INTEGER NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id
  ON public.referrals (referrer_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 8. RLS & GRANT cho toàn bộ bảng Quỹ thưởng / Vòng quay / Giới thiệu / Admin
-- -----------------------------------------------------------------------------
ALTER TABLE public.reward_economy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wheel_prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wheel_spins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_payout_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_point_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reward_economy_settings_select_auth" ON public.reward_economy_settings;
CREATE POLICY "reward_economy_settings_select_auth"
  ON public.reward_economy_settings FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "wheel_prizes_select_authenticated" ON public.wheel_prizes;
CREATE POLICY "wheel_prizes_select_authenticated"
  ON public.wheel_prizes FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "wheel_spins_select_own" ON public.wheel_spins;
CREATE POLICY "wheel_spins_select_own"
  ON public.wheel_spins FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reward_payout_requests_select_own" ON public.reward_payout_requests;
CREATE POLICY "reward_payout_requests_select_own"
  ON public.reward_payout_requests FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reward_payout_requests_insert_own" ON public.reward_payout_requests;

DROP POLICY IF EXISTS "reward_redemptions_select_own" ON public.reward_redemptions;
CREATE POLICY "reward_redemptions_select_own"
  ON public.reward_redemptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "referral_events_select_own" ON public.referral_events;
CREATE POLICY "referral_events_select_own"
  ON public.referral_events FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_user_id);

DROP POLICY IF EXISTS "referrals_select_participant" ON public.referrals;
CREATE POLICY "referrals_select_participant"
  ON public.referrals FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id);

GRANT SELECT ON
  public.reward_economy_settings,
  public.wheel_prizes,
  public.wheel_spins,
  public.reward_payout_requests,
  public.reward_redemptions,
  public.referral_events,
  public.referrals
TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.reward_payout_requests FROM anon, authenticated;

GRANT ALL PRIVILEGES ON
  public.reward_economy_settings,
  public.wheel_prizes,
  public.wheel_spins,
  public.reward_payout_requests,
  public.reward_redemptions,
  public.admin_point_adjustments,
  public.referral_events,
  public.referrals
TO service_role;

-- -----------------------------------------------------------------------------
-- 9. RPC nguyên tử public.spin_wheel_atomic
--    - Khớp profiles.id = p_user_id (KHÔNG dùng profiles.user_id)
--    - Ghi đồng bộ cả prize_name/prize_label & cost_points/points_spent
--    - Giữ nguyên trần quỹ thưởng cứng 50.000đ/tháng + khóa theo doanh thu Pro
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spin_wheel_atomic(
  p_user_id UUID,
  p_prize_id UUID,
  p_prize_code TEXT,
  p_prize_name TEXT,
  p_reward_type TEXT,
  p_reward_value INTEGER,
  p_streak_freeze_cap INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_vn_now TIMESTAMP;
  v_today DATE;
  v_month_start DATE;
  v_next_month_start DATE;
  v_week_start DATE;
  v_next_week_start DATE;
  v_settings public.reward_economy_settings%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_prize public.wheel_prizes%ROWTYPE;
  v_prize_exists BOOLEAN := false;
  v_is_real BOOLEAN;
  v_effective_budget BIGINT;
  v_pro_revenue BIGINT := 0;
  v_month_used BIGINT := 0;
  v_week_used BIGINT := 0;
  v_active_days INTEGER := 0;
  v_real_wins INTEGER := 0;
  v_spins_today INTEGER := 0;
  v_spin_cost INTEGER;
  v_daily_limit INTEGER;
  v_prize_value INTEGER;
  v_coins_after INTEGER;
  v_freezes_after INTEGER;
  v_pro_expires_at TIMESTAMPTZ;
  v_remaining_stock INTEGER;
  v_spin_id UUID;
  v_prize_type TEXT;
  v_prize_code TEXT;
  v_prize_name TEXT;
  v_prize_id UUID;
BEGIN
  SELECT * INTO v_settings
  FROM public.reward_economy_settings
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reward economy settings are not configured';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.profiles (id)
    VALUES (p_user_id)
    ON CONFLICT (id) DO NOTHING;

    SELECT * INTO v_profile
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'profile_not_found');
  END IF;

  v_vn_now := v_now AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_today := v_vn_now::DATE;
  v_month_start := date_trunc('month', v_vn_now)::DATE;
  v_next_month_start := (v_month_start + INTERVAL '1 month')::DATE;
  v_week_start := v_today - (extract(isodow FROM v_today)::INTEGER - 1);
  v_next_week_start := v_week_start + 7;
  v_spin_cost := GREATEST(0, COALESCE(v_settings.wheel_spin_cost, 50));
  v_daily_limit := GREATEST(1, COALESCE(v_settings.wheel_max_daily_spins, 2));

  SELECT count(*)::INTEGER INTO v_spins_today
  FROM public.wheel_spins
  WHERE user_id = p_user_id AND spin_date = v_today;

  IF v_spins_today >= v_daily_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'daily_limit');
  END IF;

  IF COALESCE(v_profile.ting_coins, 0) < v_spin_cost THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_points');
  END IF;

  v_prize_type := p_reward_type;
  v_prize_code := p_prize_code;
  v_prize_name := p_prize_name;
  v_prize_value := GREATEST(0, COALESCE(p_reward_value, 0));
  v_prize_id := p_prize_id;
  v_remaining_stock := NULL;

  IF p_prize_id IS NOT NULL THEN
    SELECT * INTO v_prize
    FROM public.wheel_prizes
    WHERE id = p_prize_id
    FOR UPDATE;
  ELSE
    SELECT * INTO v_prize
    FROM public.wheel_prizes
    WHERE code = p_prize_code
    FOR UPDATE;
  END IF;

  IF FOUND THEN
    IF NOT v_prize.is_active THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    v_prize_exists := true;
    v_prize_id := v_prize.id;
    v_prize_code := v_prize.code;
    v_prize_type := COALESCE(NULLIF(v_prize.reward_type, ''), NULLIF(v_prize.prize_type, ''), p_reward_type, 'points');
    v_prize_name := COALESCE(NULLIF(v_prize.name, ''), NULLIF(v_prize.label, ''), p_prize_name, v_prize.code);
    v_prize_value := GREATEST(
      0,
      CASE
        WHEN COALESCE(v_prize.reward_value, 0) > 0 THEN v_prize.reward_value
        ELSE COALESCE(v_prize.value_amount, 0)
      END
    );
    v_remaining_stock := v_prize.remaining_stock;

    IF v_prize_code IS DISTINCT FROM p_prize_code
      OR v_prize_type IS DISTINCT FROM p_reward_type
      OR v_prize_value IS DISTINCT FROM GREATEST(0, COALESCE(p_reward_value, 0))
    THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;
  ELSIF p_prize_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
  END IF;

  v_is_real := v_prize_type IN ('cash_bank', 'phone_card');

  IF v_is_real THEN
    IF NOT v_prize_exists THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    IF v_prize.remaining_stock IS NOT NULL AND v_prize.remaining_stock <= 0 THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    SELECT count(*)::INTEGER INTO v_real_wins
    FROM public.wheel_spins
    WHERE user_id = p_user_id
      AND requires_payout = true
      AND spin_date >= v_month_start
      AND spin_date < v_next_month_start;

    SELECT count(DISTINCT (occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE)::INTEGER
    INTO v_active_days
    FROM public.transactions
    WHERE user_id = p_user_id
      AND category IS DISTINCT FROM 'balance_adjustment'
      AND occurred_at >= v_now - INTERVAL '30 days';

    IF v_real_wins >= 1 OR v_active_days < 7 THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'real_prize_not_eligible');
    END IF;

    IF v_settings.emergency_pause_cash_prizes THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'budget');
    END IF;

    SELECT COALESCE(sum(GREATEST(0, amount)), 0)::BIGINT INTO v_pro_revenue
    FROM public.pro_orders
    WHERE status IN ('approved', 'completed')
      AND (
        CASE
          WHEN status = 'completed' THEN COALESCE(updated_at, approved_at, created_at)
          ELSE COALESCE(approved_at, updated_at, created_at)
        END AT TIME ZONE 'Asia/Ho_Chi_Minh'
      )::DATE >= v_month_start
      AND (
        CASE
          WHEN status = 'completed' THEN COALESCE(updated_at, approved_at, created_at)
          ELSE COALESCE(approved_at, updated_at, created_at)
        END AT TIME ZONE 'Asia/Ho_Chi_Minh'
      )::DATE < v_next_month_start;

    WITH payout_totals AS (
      SELECT
        COALESCE(sum(amount) FILTER (
          WHERE status IN ('pending', 'completed')
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE >= v_month_start
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE < v_next_month_start
        ), 0)::BIGINT AS month_total,
        COALESCE(sum(amount) FILTER (
          WHERE status IN ('pending', 'completed')
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE >= v_week_start
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE < v_next_week_start
        ), 0)::BIGINT AS week_total
      FROM public.reward_payout_requests
    ),
    unclaimed_totals AS (
      SELECT
        COALESCE(sum(reward_value) FILTER (
          WHERE spin_date >= v_month_start AND spin_date < v_next_month_start
        ), 0)::BIGINT AS month_total,
        COALESCE(sum(reward_value) FILTER (
          WHERE spin_date >= v_week_start AND spin_date < v_next_week_start
        ), 0)::BIGINT AS week_total
      FROM public.wheel_spins ws
      WHERE ws.requires_payout = true
        AND NOT EXISTS (
          SELECT 1
          FROM public.reward_payout_requests rpr
          WHERE rpr.spin_id = ws.id
        )
    )
    SELECT payout_totals.month_total + unclaimed_totals.month_total,
           payout_totals.week_total + unclaimed_totals.week_total
    INTO v_month_used, v_week_used
    FROM payout_totals, unclaimed_totals;

    v_effective_budget := LEAST(
      50000,
      GREATEST(0, v_settings.monthly_budget_vnd),
      GREATEST(0, v_settings.seed_budget_vnd)
        + floor(
          GREATEST(0, v_pro_revenue)
          * LEAST(100, GREATEST(0, v_settings.revenue_share_percent)) / 100.0
        )::BIGINT
    );

    IF v_month_used + v_prize_value > v_effective_budget
      OR (
        v_settings.weekly_cap_vnd > 0
        AND v_week_used + v_prize_value > v_settings.weekly_cap_vnd
      )
    THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'budget');
    END IF;
  END IF;

  IF v_prize_exists AND v_prize.monthly_limit IS NOT NULL AND v_prize.remaining_stock IS NOT NULL THEN
    UPDATE public.wheel_prizes
    SET remaining_stock = GREATEST(0, remaining_stock - 1),
        updated_at = v_now
    WHERE id = v_prize.id;
    v_remaining_stock := GREATEST(0, v_prize.remaining_stock - 1);
  END IF;

  v_coins_after := COALESCE(v_profile.ting_coins, 0) - v_spin_cost;
  IF v_prize_type = 'points' THEN
    v_coins_after := v_coins_after + v_prize_value;
  END IF;

  v_freezes_after := COALESCE(v_profile.streak_freezes, 1);
  IF v_prize_type = 'shield' THEN
    v_freezes_after := LEAST(
      GREATEST(0, p_streak_freeze_cap),
      v_freezes_after + v_prize_value
    );
  END IF;

  v_pro_expires_at := v_profile.pro_expires_at;
  IF v_prize_type = 'pro_days' AND v_prize_value > 0 THEN
    v_pro_expires_at := GREATEST(v_now, COALESCE(v_profile.pro_expires_at, v_now))
      + make_interval(days => v_prize_value);
  END IF;

  INSERT INTO public.wheel_spins (
    user_id,
    prize_id,
    prize_code,
    prize_name,
    prize_label,
    reward_type,
    reward_value,
    cost_points,
    points_spent,
    spin_date,
    requires_payout
  ) VALUES (
    p_user_id,
    v_prize_id,
    v_prize_code,
    v_prize_name,
    v_prize_name,
    v_prize_type,
    CASE WHEN v_prize_type = 'miss' THEN 0 ELSE v_prize_value END,
    v_spin_cost,
    v_spin_cost,
    v_today,
    v_is_real
  )
  RETURNING id INTO v_spin_id;

  UPDATE public.profiles
  SET ting_coins = v_coins_after,
      streak_freezes = v_freezes_after,
      plan = CASE WHEN v_prize_type = 'pro_days' AND v_prize_value > 0 THEN 'pro' ELSE plan END,
      pro_expires_at = v_pro_expires_at,
      updated_at = v_now
  WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'spin_id', v_spin_id,
    'created_at', v_now,
    'ting_coins', v_coins_after,
    'streak_freezes', v_freezes_after,
    'pro_expires_at', v_pro_expires_at,
    'remaining_stock', v_remaining_stock,
    'spins_today', v_spins_today + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.spin_wheel_atomic(
  UUID, UUID, TEXT, TEXT, TEXT, INTEGER, INTEGER
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spin_wheel_atomic(
  UUID, UUID, TEXT, TEXT, TEXT, INTEGER, INTEGER
) TO service_role;

-- Làm mới schema cache PostgREST ngay lập tức
NOTIFY pgrst, 'reload schema';
