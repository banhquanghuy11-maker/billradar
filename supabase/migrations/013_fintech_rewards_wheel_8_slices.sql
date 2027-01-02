-- =============================================================================
-- Migration 013: Làm mới 8 ô Vòng quay phong cách fintech tối giản (Idempotent)
-- - Đặt DEFAULT cho stock_month & DROP NOT NULL trên monthly_limit/remaining_stock
-- - Bổ sung 'miss' vào CHECK constraint của reward_type & prize_type
-- - Tắt toàn bộ mã cũ và đồng bộ đủ cả cột chuẩn lẫn cột Singapore
-- =============================================================================

ALTER TABLE public.wheel_prizes
  ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS short_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS emoji TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS color TEXT NOT NULL DEFAULT '#10B981',
  ADD COLUMN IF NOT EXISTS color_hex TEXT NOT NULL DEFAULT '#10B981',
  ADD COLUMN IF NOT EXISTS reward_type TEXT NOT NULL DEFAULT 'points',
  ADD COLUMN IF NOT EXISTS prize_type TEXT NOT NULL DEFAULT 'points',
  ADD COLUMN IF NOT EXISTS reward_value INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS value_amount INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS requires_payout BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stock_month TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.wheel_prizes
  ALTER COLUMN stock_month SET DEFAULT to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'),
  ALTER COLUMN monthly_limit DROP NOT NULL,
  ALTER COLUMN remaining_stock DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_wheel_prizes_code_unique
  ON public.wheel_prizes (code);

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

ALTER TABLE public.wheel_prizes
  ADD CONSTRAINT wheel_prizes_reward_type_check
  CHECK (reward_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points', 'miss'));

ALTER TABLE public.wheel_prizes
  ADD CONSTRAINT wheel_prizes_prize_type_check
  CHECK (prize_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points', 'miss'));

-- Tắt các ô giải cũ không còn dùng trên vòng quay 8 ô mới
UPDATE public.wheel_prizes
SET is_active = false,
    updated_at = now()
WHERE code NOT IN (
  'miss_1', 'points_15', 'shield_1x', 'pro_7d',
  'miss_2', 'points_30', 'pro_30d', 'cash_20k'
);

-- Đồng bộ 8 ô mới với đúng tên, nhãn ngắn, bảng màu fintech và giá trị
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
