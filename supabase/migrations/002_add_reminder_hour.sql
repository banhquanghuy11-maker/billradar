-- =============================================================================
-- TingVí - Migration 002: Custom Reminder Hour per User
-- Cho phép mỗi người dùng chọn khung giờ nhận chuông nhắc (giờ Việt Nam UTC+7):
-- 07:00, 08:00 (mặc định), 09:00, 12:00, 18:00, 20:00, 21:00
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS reminder_hour INT NOT NULL DEFAULT 8;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_profiles_reminder_hour'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_reminder_hour
      CHECK (reminder_hour IN (7, 8, 9, 12, 18, 20, 21));
  END IF;
END
$$;
