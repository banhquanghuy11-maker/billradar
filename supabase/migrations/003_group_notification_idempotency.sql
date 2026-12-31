-- =============================================================================
-- TingVí - Migration 003: Per-Member Group Notification Idempotency
-- Cập nhật ràng buộc chống gửi trùng của notification_logs để tính theo TỪNG
-- thành viên (user_id + item_id + due_date_snapshot + channel + days_before),
-- đảm bảo tất cả thành viên trong Nhóm chung đều nhận thông báo độc lập.
-- =============================================================================

ALTER TABLE public.notification_logs
  DROP CONSTRAINT IF EXISTS uq_notification_logs_idempotency;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'uq_notification_logs_user_idempotency'
  ) THEN
    ALTER TABLE public.notification_logs
      ADD CONSTRAINT uq_notification_logs_user_idempotency
      UNIQUE (user_id, item_id, due_date_snapshot, channel, days_before);
  END IF;
END
$$;
