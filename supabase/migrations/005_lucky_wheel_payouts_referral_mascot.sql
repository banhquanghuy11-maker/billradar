-- =============================================================================
-- Migration 005: Vòng quay quà thật, Trả thưởng 2 chiều, Chia sẻ/Mời bạn & Bé Ví Tiến hóa
-- =============================================================================

-- 1. Bổ sung cột mới trên public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mascot_xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mascot_stage INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_share_reward_date DATE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_referral_code_unique
  ON public.profiles (referral_code)
  WHERE referral_code IS NOT NULL;

-- 2. Bảng giải thưởng Vòng quay (khóa ngân sách theo tháng + điều kiện ngày hoạt động)
CREATE TABLE IF NOT EXISTS public.wheel_prizes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short_label TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🎁',
  color TEXT NOT NULL DEFAULT '#10B981',
  reward_type TEXT NOT NULL CHECK (reward_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points')),
  reward_value INTEGER NOT NULL DEFAULT 0,
  weight INTEGER NOT NULL DEFAULT 10 CHECK (weight >= 0),
  monthly_limit INTEGER,
  remaining_stock INTEGER,
  stock_month TEXT,
  min_active_days INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed 6 ô thưởng mặc định (an toàn khi chạy lại nhiều lần)
INSERT INTO public.wheel_prizes (
  code, name, short_label, emoji, color, reward_type, reward_value,
  weight, monthly_limit, remaining_stock, stock_month, min_active_days, sort_order, is_active
) VALUES
  ('coffee_20k', 'Mời Cà phê 20k', 'Cà phê 20k', '☕', '#F59E0B', 'cash_bank', 20000, 4, 5, 5, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 5, 1, true),
  ('card_10k', 'Thẻ cào / Data 10k', 'Thẻ 10k', '📱', '#EC4899', 'phone_card', 10000, 8, 10, 10, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 3, 2, true),
  ('pro_7d', 'TingVí Pro 7 ngày', 'Pro 7 ngày', '👑', '#8B5CF6', 'pro_days', 7, 14, NULL, NULL, NULL, 0, 3, true),
  ('pro_3d', 'TingVí Pro 3 ngày', 'Pro 3 ngày', '✨', '#0EA5E9', 'pro_days', 3, 24, NULL, NULL, NULL, 0, 4, true),
  ('shield_1x', 'Khiên giữ chuỗi', '+1 Khiên', '🛡️', '#10B981', 'shield', 1, 22, NULL, NULL, NULL, 0, 5, true),
  ('points_30', 'Hoàn +30 Điểm Ting', '+30 Điểm', '🪙', '#F97316', 'points', 30, 28, NULL, NULL, NULL, 0, 6, true)
ON CONFLICT (code) DO NOTHING;

-- 3. Lịch sử lượt quay Vòng quay
CREATE TABLE IF NOT EXISTS public.wheel_spins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  prize_id UUID REFERENCES public.wheel_prizes(id) ON DELETE SET NULL,
  prize_code TEXT NOT NULL,
  prize_name TEXT NOT NULL,
  reward_type TEXT NOT NULL,
  reward_value INTEGER NOT NULL DEFAULT 0,
  cost_points INTEGER NOT NULL DEFAULT 50,
  spin_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
  requires_payout BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wheel_spins_user_date
  ON public.wheel_spins (user_id, spin_date DESC);

-- 4. Yêu cầu nhận thưởng thật 2 chiều (User <-> Admin)
CREATE TABLE IF NOT EXISTS public.reward_payout_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  spin_id UUID UNIQUE NOT NULL REFERENCES public.wheel_spins(id) ON DELETE CASCADE,
  prize_code TEXT NOT NULL,
  prize_name TEXT NOT NULL,
  payout_type TEXT NOT NULL CHECK (payout_type IN ('bank', 'phone_card')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  bank_bin TEXT,
  bank_name TEXT,
  bank_account_no TEXT,
  bank_account_name TEXT,
  phone_number TEXT,
  telco TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'rejected')),
  admin_note TEXT,
  points_refunded BOOLEAN NOT NULL DEFAULT false,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_payout_requests_status_created
  ON public.reward_payout_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reward_payout_requests_user
  ON public.reward_payout_requests (user_id, created_at DESC);

-- 5. Sự kiện Mời bạn đăng ký & Thưởng trung thành chống clone đợt 2
CREATE TABLE IF NOT EXISTS public.referral_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  referrer_signup_points INTEGER NOT NULL DEFAULT 30,
  referred_signup_points INTEGER NOT NULL DEFAULT 20,
  active_bonus_points INTEGER NOT NULL DEFAULT 50,
  active_bonus_awarded BOOLEAN NOT NULL DEFAULT false,
  active_bonus_awarded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_events_referrer
  ON public.referral_events (referrer_id, created_at DESC);

-- 6. Thông báo trong app (Chuông thông báo)
CREATE TABLE IF NOT EXISTS public.in_app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT,
  metadata JSONB,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_in_app_notifications_user_unread
  ON public.in_app_notifications (user_id, is_read, created_at DESC);

-- =============================================================================
-- Row Level Security (RLS) & Grants
-- =============================================================================

ALTER TABLE public.wheel_prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wheel_spins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_payout_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.in_app_notifications ENABLE ROW LEVEL SECURITY;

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
CREATE POLICY "reward_payout_requests_insert_own"
  ON public.reward_payout_requests FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "referral_events_select_own" ON public.referral_events;
CREATE POLICY "referral_events_select_own"
  ON public.referral_events FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id);

DROP POLICY IF EXISTS "in_app_notifications_select_own" ON public.in_app_notifications;
CREATE POLICY "in_app_notifications_select_own"
  ON public.in_app_notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "in_app_notifications_update_own" ON public.in_app_notifications;
CREATE POLICY "in_app_notifications_update_own"
  ON public.in_app_notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT ON public.wheel_prizes TO authenticated;
GRANT SELECT ON public.wheel_spins TO authenticated;
GRANT SELECT, INSERT ON public.reward_payout_requests TO authenticated;
GRANT SELECT ON public.referral_events TO authenticated;
GRANT SELECT, UPDATE ON public.in_app_notifications TO authenticated;
GRANT ALL ON public.wheel_prizes, public.wheel_spins, public.reward_payout_requests, public.referral_events, public.in_app_notifications TO service_role;
