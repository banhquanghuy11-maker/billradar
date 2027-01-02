-- =============================================================================
-- Migration 013: Làm mới 8 ô Vòng quay phong cách fintech tối giản
-- - Bổ sung 'miss' vào CHECK constraint của public.wheel_prizes.reward_type
-- - Tắt toàn bộ mã giải thưởng cũ (coffee_20k, card_10k, pro_3d, ...)
-- - Đồng bộ chính xác 8 mã mới & cột reward_value (0, 15, 1, 7, 0, 30, 30, 20000)
-- =============================================================================

ALTER TABLE public.wheel_prizes
  DROP CONSTRAINT IF EXISTS wheel_prizes_reward_type_check;

ALTER TABLE public.wheel_prizes
  ADD CONSTRAINT wheel_prizes_reward_type_check
  CHECK (reward_type IN ('cash_bank', 'phone_card', 'pro_days', 'shield', 'points', 'miss'));

-- Tắt các ô giải cũ không còn dùng trên vòng quay 8 ô mới
UPDATE public.wheel_prizes
SET is_active = false,
    updated_at = now()
WHERE code NOT IN (
  'miss_1',
  'points_15',
  'shield_1x',
  'pro_7d',
  'miss_2',
  'points_30',
  'pro_30d',
  'cash_20k'
);

-- Đồng bộ 8 ô mới với đúng tên, nhãn ngắn, bảng màu fintech và reward_value
INSERT INTO public.wheel_prizes (
  code,
  name,
  short_label,
  emoji,
  color,
  reward_type,
  reward_value,
  weight,
  monthly_limit,
  remaining_stock,
  stock_month,
  min_active_days,
  sort_order,
  is_active
) VALUES
  ('miss_1',    'Chúc may mắn',       'May mắn',     '🍀', '#E2E8F0', 'miss',      0,     26, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 1, true),
  ('points_15', '+15 Điểm Ting',      '+15 điểm',    '🪙', '#10B981', 'points',    15,    22, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 2, true),
  ('shield_1x', 'Khiên giữ chuỗi',    'Khiên x1',    '🛡️', '#0284C7', 'shield',    1,     14, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 3, true),
  ('pro_7d',    'TingVí Pro 7 ngày',  'Pro 7 ngày',  '👑', '#6D28D9', 'pro_days',  7,     10, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 4, true),
  ('miss_2',    'Lần sau nhé',        'Lần sau',     '✨', '#CBD5E1', 'miss',      0,     20, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 5, true),
  ('points_30', '+30 Điểm Ting',      '+30 điểm',    '💎', '#0D9488', 'points',    30,    12, NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 6, true),
  ('pro_30d',   'TingVí Pro 1 tháng', 'Pro 1 tháng', '🌟', '#4C1D95', 'pro_days',  30,    4,  NULL, NULL, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 0, 7, true),
  ('cash_20k',  'Lì xì 20.000đ',      'Lì xì 20K',   '🧧', '#D97706', 'cash_bank', 20000, 2,  2,    2,    to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'), 7, 8, true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  short_label = EXCLUDED.short_label,
  emoji = EXCLUDED.emoji,
  color = EXCLUDED.color,
  reward_type = EXCLUDED.reward_type,
  reward_value = EXCLUDED.reward_value,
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

-- Bảo đảm cột reward_value của 8 mã luôn đúng tuyệt đối kể cả khi chạy lẻ trên DB hiện hữu
UPDATE public.wheel_prizes
SET reward_value = CASE code
      WHEN 'miss_1'    THEN 0
      WHEN 'points_15' THEN 15
      WHEN 'shield_1x' THEN 1
      WHEN 'pro_7d'    THEN 7
      WHEN 'miss_2'    THEN 0
      WHEN 'points_30' THEN 30
      WHEN 'pro_30d'   THEN 30
      WHEN 'cash_20k'  THEN 20000
      ELSE reward_value
    END,
    updated_at = now()
WHERE code IN ('miss_1', 'points_15', 'shield_1x', 'pro_7d', 'miss_2', 'points_30', 'pro_30d', 'cash_20k');
