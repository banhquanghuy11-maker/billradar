-- =============================================================================
-- Migration: 20270102_rebuild_reward_store.sql
-- Mục đích: Xây lại gọn sạch toàn bộ DB cho "Cửa hàng Điểm Ting" (Vòng quay + Đổi quà)
-- Khớp 100% schema thực tế trên Supabase Singapore & chạy lại nhiều lần không lỗi (Idempotent)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Bảo đảm bảng public.profiles (khóa chính `id`, KHÔNG có `user_id`)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ting_coins INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS streak_freezes INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS excel_export_credits INTEGER NOT NULL DEFAULT 0;

-- -----------------------------------------------------------------------------
-- 2. Đồng bộ public.reward_economy_settings (id = 1)
-- -----------------------------------------------------------------------------
ALTER TABLE public.reward_economy_settings
  ADD COLUMN IF NOT EXISTS monthly_budget_vnd INTEGER NOT NULL DEFAULT 50000,
  ADD COLUMN IF NOT EXISTS emergency_pause_cash_prizes BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS spin_cost_points INTEGER NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS daily_spin_limit INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS daily_checkin_points INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS referral_signup_points INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS referral_active_bonus_points INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS revenue_share_percent INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS seed_budget_vnd INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weekly_cap_vnd INTEGER NOT NULL DEFAULT 20000,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Gỡ constraint cũ trên spin_cost_points / wheel_spin_cost để cho phép 0 (miễn phí) nếu cần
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
      AND t.relname = 'reward_economy_settings'
      AND c.contype = 'c'
      AND (
        pg_get_constraintdef(c.oid) ILIKE '%spin_cost%'
        OR pg_get_constraintdef(c.oid) ILIKE '%monthly_budget_vnd%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.reward_economy_settings DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

INSERT INTO public.reward_economy_settings (
  id,
  monthly_budget_vnd,
  emergency_pause_cash_prizes,
  spin_cost_points,
  daily_spin_limit,
  revenue_share_percent,
  seed_budget_vnd,
  weekly_cap_vnd,
  updated_at
) VALUES (
  1, 50000, false, 20, 2, 50, 0, 20000, now()
)
ON CONFLICT (id) DO UPDATE SET
  spin_cost_points = 20,
  daily_spin_limit = 2,
  monthly_budget_vnd = 50000,
  revenue_share_percent = 50,
  seed_budget_vnd = 0,
  weekly_cap_vnd = COALESCE(public.reward_economy_settings.weekly_cap_vnd, 20000),
  updated_at = now();

-- Đồng bộ luôn các cột cũ nếu từng được thêm từ migration trước
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_economy_settings' AND column_name = 'wheel_spin_cost'
  ) THEN
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN wheel_spin_cost SET DEFAULT 20';
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN wheel_spin_cost DROP NOT NULL';
    EXECUTE 'UPDATE public.reward_economy_settings SET wheel_spin_cost = spin_cost_points WHERE id = 1';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reward_economy_settings' AND column_name = 'wheel_max_daily_spins'
  ) THEN
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN wheel_max_daily_spins SET DEFAULT 2';
    EXECUTE 'ALTER TABLE public.reward_economy_settings ALTER COLUMN wheel_max_daily_spins DROP NOT NULL';
    EXECUTE 'UPDATE public.reward_economy_settings SET wheel_max_daily_spins = daily_spin_limit WHERE id = 1';
  END IF;
END $$;

ALTER TABLE public.reward_economy_settings
  ADD CONSTRAINT reward_economy_settings_monthly_hard_cap_check
    CHECK (monthly_budget_vnd BETWEEN 0 AND 50000);

-- -----------------------------------------------------------------------------
-- 3. Dọn sạch & nạp chuẩn 8 ô public.wheel_prizes
-- -----------------------------------------------------------------------------
ALTER TABLE public.wheel_prizes
  ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS short_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS prize_type TEXT NOT NULL DEFAULT 'points',
  ADD COLUMN IF NOT EXISTS value_amount INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weight INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS monthly_limit INTEGER,
  ADD COLUMN IF NOT EXISTS remaining_stock INTEGER,
  ADD COLUMN IF NOT EXISTS stock_month TEXT,
  ADD COLUMN IF NOT EXISTS requires_payout BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS min_active_days INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS color_hex TEXT NOT NULL DEFAULT '#10B981',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 1;

-- Đặt DEFAULT tháng hiện tại giờ VN & gỡ NOT NULL gây kẹt ở stock_month / monthly_limit / remaining_stock
ALTER TABLE public.wheel_prizes
  ALTER COLUMN stock_month SET DEFAULT to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'),
  ALTER COLUMN stock_month DROP NOT NULL,
  ALTER COLUMN monthly_limit DROP NOT NULL,
  ALTER COLUMN remaining_stock DROP NOT NULL;

-- Gỡ NOT NULL ở mọi cột phụ có thể tồn tại từ migration cũ (id, name, color, reward_type, reward_value, emoji, ...)
DO $$
DECLARE
  col_rec RECORD;
BEGIN
  FOR col_rec IN
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'wheel_prizes'
      AND is_nullable = 'NO'
      AND column_name NOT IN (
        'code', 'label', 'short_label', 'prize_type', 'value_amount',
        'weight', 'requires_payout', 'min_active_days', 'color_hex', 'is_active', 'sort_order'
      )
  LOOP
    IF col_rec.column_name = 'id' AND col_rec.data_type = 'uuid' THEN
      EXECUTE 'ALTER TABLE public.wheel_prizes ALTER COLUMN id SET DEFAULT gen_random_uuid()';
    ELSIF col_rec.data_type IN ('text', 'character varying') THEN
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I SET DEFAULT ''''', col_rec.column_name);
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
    ELSIF col_rec.data_type IN ('integer', 'bigint', 'smallint', 'numeric') THEN
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I SET DEFAULT 0', col_rec.column_name);
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
    ELSIF col_rec.data_type = 'boolean' THEN
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I SET DEFAULT false', col_rec.column_name);
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
    ELSIF col_rec.data_type LIKE 'timestamp%' THEN
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I SET DEFAULT now()', col_rec.column_name);
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
    ELSE
      EXECUTE format('ALTER TABLE public.wheel_prizes ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
    END IF;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_wheel_prizes_code_unique
  ON public.wheel_prizes (code);

-- Gỡ mọi CHECK constraint cũ trên prize_type / reward_type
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
        pg_get_constraintdef(c.oid) ILIKE '%prize_type%'
        OR pg_get_constraintdef(c.oid) ILIKE '%reward_type%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.wheel_prizes DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

-- Tắt toàn bộ mã cũ không thuộc 8 ô chuẩn
UPDATE public.wheel_prizes
SET is_active = false
WHERE code NOT IN (
  'miss_1', 'points_15', 'shield_1x', 'pro_7d',
  'miss_2', 'points_30', 'pro_30d', 'cash_20k'
);

-- Nạp chính xác 8 ô Vòng quay mới (tổng weight = 100)
INSERT INTO public.wheel_prizes (
  code,
  label,
  short_label,
  prize_type,
  value_amount,
  weight,
  monthly_limit,
  remaining_stock,
  stock_month,
  requires_payout,
  min_active_days,
  color_hex,
  is_active,
  sort_order
) VALUES
  ('miss_1',    'Chúc may mắn',       'May mắn',     'miss',      0,     20, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#F1F5F9', true, 1),
  ('points_15', '+15 Điểm Ting',      '+15 điểm',    'points',    15,    25, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#10B981', true, 2),
  ('shield_1x', 'Khiên giữ chuỗi',    'Khiên x1',    'shield',    1,     12, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#0D9488', true, 3),
  ('pro_7d',    'TingVí Pro 7 ngày',  'Pro 7 ngày',  'pro_days',  7,     10, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#3730A3', true, 4),
  ('miss_2',    'Lần sau nhé',        'Lần sau',     'miss',      0,     15, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#E2E8F0', true, 5),
  ('points_30', '+30 Điểm Ting',      '+30 điểm',    'points',    30,    12, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#047857', true, 6),
  ('pro_30d',   'TingVí Pro 1 tháng', 'Pro 1 tháng', 'pro_days',  30,    4,  NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), false, 0, '#1E293B', true, 7),
  ('cash_20k',  'Lì xì 20.000đ',      'Lì xì 20K',   'cash_bank', 20000, 2,  2,    2,    to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), true,  7, '#D97706', true, 8)
ON CONFLICT (code) DO UPDATE SET
  label = EXCLUDED.label,
  short_label = EXCLUDED.short_label,
  prize_type = EXCLUDED.prize_type,
  value_amount = EXCLUDED.value_amount,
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
  requires_payout = EXCLUDED.requires_payout,
  min_active_days = EXCLUDED.min_active_days,
  color_hex = EXCLUDED.color_hex,
  is_active = true,
  sort_order = EXCLUDED.sort_order;

-- Đồng bộ sang các cột phụ từ migration cũ nếu tồn tại (name, color, reward_type, reward_value)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'wheel_prizes' AND column_name = 'name'
  ) THEN
    EXECUTE 'UPDATE public.wheel_prizes SET name = label';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'wheel_prizes' AND column_name = 'color'
  ) THEN
    EXECUTE 'UPDATE public.wheel_prizes SET color = color_hex';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'wheel_prizes' AND column_name = 'reward_type'
  ) THEN
    EXECUTE 'UPDATE public.wheel_prizes SET reward_type = prize_type';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'wheel_prizes' AND column_name = 'reward_value'
  ) THEN
    EXECUTE 'UPDATE public.wheel_prizes SET reward_value = value_amount';
  END IF;
END $$;

UPDATE public.wheel_prizes
SET prize_type = 'points'
WHERE prize_type NOT IN ('miss', 'points', 'shield', 'pro_days', 'cash_bank', 'phone_card');

ALTER TABLE public.wheel_prizes
  ADD CONSTRAINT wheel_prizes_prize_type_check
  CHECK (prize_type IN ('miss', 'points', 'shield', 'pro_days', 'cash_bank', 'phone_card'));

-- -----------------------------------------------------------------------------
-- 4. Gỡ ràng buộc NOT NULL dư thừa trên public.wheel_spins & public.reward_payout_requests
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  col_rec RECORD;
BEGIN
  FOR col_rec IN
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'wheel_spins'
      AND is_nullable = 'NO'
      AND column_name NOT IN ('id', 'user_id', 'prize_code', 'prize_label', 'points_spent', 'spin_date', 'created_at')
  LOOP
    IF col_rec.data_type IN ('text', 'character varying') THEN
      EXECUTE format('ALTER TABLE public.wheel_spins ALTER COLUMN %I SET DEFAULT ''''', col_rec.column_name);
    ELSIF col_rec.data_type IN ('integer', 'bigint', 'smallint', 'numeric') THEN
      EXECUTE format('ALTER TABLE public.wheel_spins ALTER COLUMN %I SET DEFAULT 0', col_rec.column_name);
    ELSIF col_rec.data_type = 'boolean' THEN
      EXECUTE format('ALTER TABLE public.wheel_spins ALTER COLUMN %I SET DEFAULT false', col_rec.column_name);
    END IF;
    EXECUTE format('ALTER TABLE public.wheel_spins ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_wheel_spins_user_date
  ON public.wheel_spins (user_id, spin_date DESC);

ALTER TABLE public.reward_payout_requests
  ADD COLUMN IF NOT EXISTS redemption_id UUID;

ALTER TABLE public.reward_payout_requests
  ALTER COLUMN spin_id DROP NOT NULL;

DO $$
DECLARE
  col_rec RECORD;
BEGIN
  FOR col_rec IN
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'reward_payout_requests'
      AND is_nullable = 'NO'
      AND column_name NOT IN (
        'id', 'user_id', 'prize_code', 'prize_label', 'amount_vnd',
        'payout_method', 'status', 'created_at'
      )
  LOOP
    IF col_rec.data_type IN ('text', 'character varying') THEN
      EXECUTE format('ALTER TABLE public.reward_payout_requests ALTER COLUMN %I SET DEFAULT ''''', col_rec.column_name);
    ELSIF col_rec.data_type IN ('integer', 'bigint', 'smallint', 'numeric') THEN
      EXECUTE format('ALTER TABLE public.reward_payout_requests ALTER COLUMN %I SET DEFAULT 0', col_rec.column_name);
    ELSIF col_rec.data_type = 'boolean' THEN
      EXECUTE format('ALTER TABLE public.reward_payout_requests ALTER COLUMN %I SET DEFAULT false', col_rec.column_name);
    ELSIF col_rec.data_type LIKE 'timestamp%' THEN
      EXECUTE format('ALTER TABLE public.reward_payout_requests ALTER COLUMN %I SET DEFAULT now()', col_rec.column_name);
    END IF;
    EXECUTE format('ALTER TABLE public.reward_payout_requests ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
  END LOOP;
END $$;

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
      AND (
        pg_get_constraintdef(c.oid) ILIKE '%payout_method%'
        OR pg_get_constraintdef(c.oid) ILIKE '%payout_type%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.reward_payout_requests DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_reward_payout_requests_redemption_unique
  ON public.reward_payout_requests (redemption_id)
  WHERE redemption_id IS NOT NULL;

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
-- 5. RLS & GRANT chuẩn bảo mật
-- -----------------------------------------------------------------------------
ALTER TABLE public.reward_economy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wheel_prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wheel_spins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_payout_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reward_economy_settings_select_auth" ON public.reward_economy_settings;
CREATE POLICY "reward_economy_settings_select_auth"
  ON public.reward_economy_settings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "wheel_prizes_select_authenticated" ON public.wheel_prizes;
CREATE POLICY "wheel_prizes_select_authenticated"
  ON public.wheel_prizes FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "wheel_spins_select_own" ON public.wheel_spins;
CREATE POLICY "wheel_spins_select_own"
  ON public.wheel_spins FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reward_payout_requests_select_own" ON public.reward_payout_requests;
CREATE POLICY "reward_payout_requests_select_own"
  ON public.reward_payout_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reward_payout_requests_insert_own" ON public.reward_payout_requests;

DROP POLICY IF EXISTS "reward_redemptions_select_own" ON public.reward_redemptions;
CREATE POLICY "reward_redemptions_select_own"
  ON public.reward_redemptions FOR SELECT TO authenticated USING (auth.uid() = user_id);

GRANT SELECT ON
  public.reward_economy_settings,
  public.wheel_prizes,
  public.wheel_spins,
  public.reward_payout_requests,
  public.reward_redemptions
TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.reward_payout_requests FROM anon, authenticated;

GRANT ALL PRIVILEGES ON
  public.reward_economy_settings,
  public.wheel_prizes,
  public.wheel_spins,
  public.reward_payout_requests,
  public.reward_redemptions
TO service_role;

-- -----------------------------------------------------------------------------
-- 6. RPC nguyên tử #1: public.spin_ting_wheel(p_user_id uuid, p_allow_cash boolean)
--    - Khóa dòng `profiles` theo `id = p_user_id` bằng FOR UPDATE (chống bấm đúp/âm điểm)
--    - Khi p_allow_cash = false: tự loại ô `cash_20k` / `requires_payout = true`,
--      vẫn bốc thăm bình thường trên 7 ô còn lại (tuyệt đối không báo lỗi hết quà)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spin_ting_wheel(
  p_user_id UUID,
  p_allow_cash BOOLEAN DEFAULT false
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_vn_now TIMESTAMP := v_now AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_today DATE := v_vn_now::DATE;
  v_month_key TEXT := to_char(v_vn_now, 'YYYY-MM');
  v_settings public.reward_economy_settings%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_spin_cost INTEGER;
  v_daily_limit INTEGER;
  v_spins_today INTEGER := 0;
  v_total_weight INTEGER := 0;
  v_roll DOUBLE PRECISION;
  v_cursor INTEGER := 0;
  v_rec RECORD;
  v_chosen_code TEXT;
  v_chosen_label TEXT;
  v_chosen_short_label TEXT;
  v_chosen_type TEXT;
  v_chosen_value INTEGER := 0;
  v_chosen_payout BOOLEAN := false;
  v_chosen_monthly_limit INTEGER;
  v_chosen_remaining_stock INTEGER;
  v_coins_before INTEGER;
  v_coins_after INTEGER;
  v_freezes_after INTEGER;
  v_plan_after TEXT;
  v_pro_expires_after TIMESTAMPTZ;
  v_is_lifetime BOOLEAN := false;
  v_spin_id UUID;
BEGIN
  -- 1. Khóa hàng cấu hình kinh tế (serialize các lượt quay dùng chung kho quà)
  SELECT * INTO v_settings
  FROM public.reward_economy_settings
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.reward_economy_settings (id, spin_cost_points, daily_spin_limit)
    VALUES (1, 20, 2)
    ON CONFLICT (id) DO NOTHING;

    SELECT * INTO v_settings
    FROM public.reward_economy_settings
    WHERE id = 1
    FOR UPDATE;
  END IF;

  -- 2. Khóa hàng profiles theo đúng khóa chính `id` (chống bấm đúp / trừ âm điểm)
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
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'PROFILE_NOT_FOUND',
      'error', 'Không tìm thấy hồ sơ tài khoản.'
    );
  END IF;

  v_spin_cost := GREATEST(0, COALESCE(v_settings.spin_cost_points, 20));
  v_daily_limit := GREATEST(1, COALESCE(v_settings.daily_spin_limit, 2));
  v_coins_before := GREATEST(0, COALESCE(v_profile.ting_coins, 0));

  -- 3. Kiểm tra giới hạn lượt quay trong ngày (theo ngày Việt Nam)
  SELECT count(*)::INTEGER INTO v_spins_today
  FROM public.wheel_spins
  WHERE user_id = p_user_id
    AND spin_date = v_today;

  IF v_spins_today >= v_daily_limit THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'DAILY_LIMIT_REACHED',
      'spins_today', v_spins_today,
      'daily_spin_limit', v_daily_limit,
      'ting_coins', v_coins_before
    );
  END IF;

  -- 4. Kiểm tra đủ Điểm Ting
  IF v_coins_before < v_spin_cost THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'INSUFFICIENT_POINTS',
      'spin_cost', v_spin_cost,
      'ting_coins', v_coins_before
    );
  END IF;

  -- 5. Reset kho quà theo tháng mới (nếu bước sang tháng mới)
  UPDATE public.wheel_prizes
  SET remaining_stock = monthly_limit,
      stock_month = v_month_key
  WHERE monthly_limit IS NOT NULL
    AND COALESCE(stock_month, '') <> v_month_key;

  -- 6. Tính tổng trọng số tập quà hợp lệ (khi p_allow_cash = false tự loại ô tiền mặt)
  SELECT COALESCE(sum(weight), 0)::INTEGER INTO v_total_weight
  FROM public.wheel_prizes
  WHERE is_active = true
    AND weight > 0
    AND (
      (COALESCE(requires_payout, false) = false AND prize_type NOT IN ('cash_bank', 'phone_card'))
      OR (
        p_allow_cash = true
        AND (monthly_limit IS NULL OR COALESCE(remaining_stock, 0) > 0)
      )
    );

  IF v_total_weight <= 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'NO_PRIZES_AVAILABLE',
      'error', 'Vòng quay đang được cập nhật phần thưởng.'
    );
  END IF;

  -- 7. Bốc thăm ngẫu nhiên theo trọng số trên server
  v_roll := random() * v_total_weight;

  FOR v_rec IN
    SELECT
      code,
      label,
      short_label,
      prize_type,
      value_amount,
      weight,
      requires_payout,
      monthly_limit,
      remaining_stock
    FROM public.wheel_prizes
    WHERE is_active = true
      AND weight > 0
      AND (
        (COALESCE(requires_payout, false) = false AND prize_type NOT IN ('cash_bank', 'phone_card'))
        OR (
          p_allow_cash = true
          AND (monthly_limit IS NULL OR COALESCE(remaining_stock, 0) > 0)
        )
      )
    ORDER BY sort_order ASC, code ASC
  LOOP
    v_cursor := v_cursor + v_rec.weight;
    v_chosen_code := v_rec.code;
    v_chosen_label := v_rec.label;
    v_chosen_short_label := v_rec.short_label;
    v_chosen_type := v_rec.prize_type;
    v_chosen_value := GREATEST(0, COALESCE(v_rec.value_amount, 0));
    v_chosen_payout := COALESCE(v_rec.requires_payout, false) OR v_rec.prize_type IN ('cash_bank', 'phone_card');
    v_chosen_monthly_limit := v_rec.monthly_limit;
    v_chosen_remaining_stock := v_rec.remaining_stock;
    EXIT WHEN v_roll < v_cursor;
  END LOOP;

  -- 8. Trừ tồn kho nếu là ô giới hạn theo tháng
  IF v_chosen_monthly_limit IS NOT NULL AND v_chosen_remaining_stock IS NOT NULL THEN
    UPDATE public.wheel_prizes
    SET remaining_stock = GREATEST(0, remaining_stock - 1),
        stock_month = v_month_key
    WHERE code = v_chosen_code;
  END IF;

  -- 9. Tính số dư & quyền lợi sau lượt quay
  v_coins_after := v_coins_before - v_spin_cost;
  IF v_chosen_type = 'points' AND v_chosen_value > 0 THEN
    v_coins_after := v_coins_after + v_chosen_value;
  END IF;

  v_freezes_after := GREATEST(0, COALESCE(v_profile.streak_freezes, 0));
  IF v_chosen_type = 'shield' AND v_chosen_value > 0 THEN
    v_freezes_after := LEAST(99, v_freezes_after + v_chosen_value);
  END IF;

  v_plan_after := COALESCE(v_profile.plan, 'free');
  v_pro_expires_after := v_profile.pro_expires_at;
  v_is_lifetime := (
    v_plan_after = 'pro'
    AND (
      v_pro_expires_after IS NULL
      OR v_pro_expires_after > v_now + INTERVAL '20 years'
    )
  );

  IF v_chosen_type = 'pro_days' AND v_chosen_value > 0 AND NOT v_is_lifetime THEN
    v_plan_after := 'pro';
    v_pro_expires_after := GREATEST(v_now, COALESCE(v_profile.pro_expires_at, v_now))
      + make_interval(days => v_chosen_value);
  END IF;

  -- 10. Ghi lịch sử quay vào public.wheel_spins (đúng 5 cột thật của Singapore)
  INSERT INTO public.wheel_spins (
    user_id,
    prize_code,
    prize_label,
    points_spent,
    spin_date
  ) VALUES (
    p_user_id,
    v_chosen_code,
    v_chosen_label,
    v_spin_cost,
    v_today
  )
  RETURNING id INTO v_spin_id;

  -- 11. Cập nhật số dư & quyền lợi lên public.profiles theo khóa chính `id`
  UPDATE public.profiles
  SET ting_coins = v_coins_after,
      streak_freezes = v_freezes_after,
      plan = v_plan_after,
      pro_expires_at = v_pro_expires_after,
      updated_at = v_now
  WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'spin_id', v_spin_id,
    'prize_code', v_chosen_code,
    'prize_label', v_chosen_label,
    'short_label', v_chosen_short_label,
    'prize_type', v_chosen_type,
    'value_amount', CASE WHEN v_chosen_type = 'miss' THEN 0 ELSE v_chosen_value END,
    'requires_payout', v_chosen_payout,
    'points_spent', v_spin_cost,
    'ting_coins', v_coins_after,
    'streak_freezes', v_freezes_after,
    'plan', v_plan_after,
    'pro_expires_at', v_pro_expires_after,
    'spins_today', v_spins_today + 1,
    'daily_spin_limit', v_daily_limit,
    'remaining_spins_today', GREATEST(0, v_daily_limit - (v_spins_today + 1))
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. RPC nguyên tử #2: public.redeem_ting_reward(p_user_id uuid, p_reward_code text, p_allow_cash boolean)
--    - 4 món đổi quà chuẩn:
--      1. streak_freeze_1x (80 điểm)  -> +1 Khiên giữ chuỗi
--      2. pro_7d           (300 điểm) -> +7 ngày TingVí Pro
--      3. pro_30d          (1000 điểm)-> +30 ngày TingVí Pro
--      4. cash_20k         (1200 điểm)-> Lì xì 20.000đ VietQR (chỉ mở khi p_allow_cash = true)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.redeem_ting_reward(
  p_user_id UUID,
  p_reward_code TEXT,
  p_allow_cash BOOLEAN DEFAULT false
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_profile public.profiles%ROWTYPE;
  v_cost INTEGER;
  v_label TEXT;
  v_pro_days INTEGER := 0;
  v_shield_add INTEGER := 0;
  v_requires_payout BOOLEAN := false;
  v_cash_vnd INTEGER := 0;
  v_coins_before INTEGER;
  v_coins_after INTEGER;
  v_freezes_after INTEGER;
  v_plan_after TEXT;
  v_pro_expires_after TIMESTAMPTZ;
  v_is_lifetime BOOLEAN := false;
  v_metadata JSONB := '{}'::jsonb;
  v_redemption_id UUID;
BEGIN
  IF p_reward_code = 'streak_freeze_1x' THEN
    v_cost := 80;
    v_label := 'Khiên giữ chuỗi';
    v_shield_add := 1;
  ELSIF p_reward_code = 'pro_7d' THEN
    v_cost := 300;
    v_label := 'TingVí Pro 7 ngày';
    v_pro_days := 7;
  ELSIF p_reward_code = 'pro_30d' THEN
    v_cost := 1000;
    v_label := 'TingVí Pro 1 tháng';
    v_pro_days := 30;
  ELSIF p_reward_code = 'cash_20k' THEN
    v_cost := 1200;
    v_label := 'Lì xì 20.000đ';
    v_requires_payout := true;
    v_cash_vnd := 20000;
  ELSE
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'INVALID_REWARD',
      'error', 'Phần thưởng không hợp lệ.'
    );
  END IF;

  IF v_requires_payout THEN
    PERFORM 1
    FROM public.reward_economy_settings
    WHERE id = 1
    FOR UPDATE;
  END IF;

  -- Khóa hàng profiles theo `id = p_user_id` chống bấm đúp & âm điểm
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
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'PROFILE_NOT_FOUND',
      'error', 'Không tìm thấy hồ sơ tài khoản.'
    );
  END IF;

  v_plan_after := COALESCE(v_profile.plan, 'free');
  v_pro_expires_after := v_profile.pro_expires_at;
  v_is_lifetime := (
    v_plan_after = 'pro'
    AND (
      v_pro_expires_after IS NULL
      OR v_pro_expires_after > v_now + INTERVAL '20 years'
    )
  );

  IF v_pro_days > 0 AND v_is_lifetime THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'ALREADY_LIFETIME',
      'error', 'Bạn đang sở hữu TingVí Pro Trọn đời rồi.'
    );
  END IF;

  IF v_requires_payout AND NOT p_allow_cash THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'CASH_BUDGET_LOCKED',
      'error', 'Lì xì 20.000đ tạm mở theo quỹ tháng.'
    );
  END IF;

  v_coins_before := GREATEST(0, COALESCE(v_profile.ting_coins, 0));
  IF v_coins_before < v_cost THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'INSUFFICIENT_POINTS',
      'required_points', v_cost,
      'ting_coins', v_coins_before
    );
  END IF;

  v_coins_after := v_coins_before - v_cost;
  v_freezes_after := GREATEST(0, COALESCE(v_profile.streak_freezes, 0));

  IF v_shield_add > 0 THEN
    v_freezes_after := LEAST(99, v_freezes_after + v_shield_add);
    v_metadata := jsonb_build_object('freezes_added', v_shield_add, 'next_freezes', v_freezes_after);
  ELSIF v_pro_days > 0 THEN
    v_plan_after := 'pro';
    v_pro_expires_after := GREATEST(v_now, COALESCE(v_profile.pro_expires_at, v_now))
      + make_interval(days => v_pro_days);
    v_metadata := jsonb_build_object(
      'days_added', v_pro_days,
      'previous_expires_at', v_profile.pro_expires_at,
      'next_expires_at', v_pro_expires_after
    );
  ELSIF v_requires_payout THEN
    v_metadata := jsonb_build_object('cash_value_vnd', v_cash_vnd, 'payout_method', 'bank');
  END IF;

  UPDATE public.profiles
  SET ting_coins = v_coins_after,
      streak_freezes = v_freezes_after,
      plan = v_plan_after,
      pro_expires_at = v_pro_expires_after,
      updated_at = v_now
  WHERE id = p_user_id;

  INSERT INTO public.reward_redemptions (
    user_id,
    reward_code,
    points_spent,
    reward_label,
    metadata,
    created_at
  ) VALUES (
    p_user_id,
    p_reward_code,
    v_cost,
    v_label,
    v_metadata,
    v_now
  )
  RETURNING id INTO v_redemption_id;

  RETURN jsonb_build_object(
    'ok', true,
    'redemption_id', v_redemption_id,
    'reward_code', p_reward_code,
    'reward_label', v_label,
    'points_spent', v_cost,
    'requires_payout', v_requires_payout,
    'cash_value_vnd', v_cash_vnd,
    'ting_coins', v_coins_after,
    'streak_freezes', v_freezes_after,
    'plan', v_plan_after,
    'pro_expires_at', v_pro_expires_after,
    'created_at', v_now
  );
END;
$$;

-- Chỉ cấp quyền EXECUTE cho service_role (backend server luôn kiểm soát p_allow_cash)
REVOKE ALL ON FUNCTION public.spin_ting_wheel(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spin_ting_wheel(UUID, BOOLEAN) TO service_role;

REVOKE ALL ON FUNCTION public.redeem_ting_reward(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_ting_reward(UUID, TEXT, BOOLEAN) TO service_role;

-- Làm mới schema cache PostgREST ngay lập tức
NOTIFY pgrst, 'reload schema';
