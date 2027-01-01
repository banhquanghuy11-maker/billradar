-- ============================================================================
-- Migration 007: Thành viên ảo trong Nhóm (group_guests) & Mở tạm Pro 24h
-- ============================================================================

-- 1. Cột đánh dấu đã từng dùng đặc quyền mở tạm Pro 24h (mỗi tài khoản chỉ 1 lần)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS pro_grace_used BOOLEAN NOT NULL DEFAULT false;

-- 2. Bảng Thành viên ảo (khách không cần tài khoản TingVí) trong Nhóm chung
CREATE TABLE IF NOT EXISTS public.group_guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) >= 1 AND char_length(display_name) <= 60),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_group_guests_group_id
  ON public.group_guests (group_id, created_at ASC);

ALTER TABLE public.group_guests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "group_guests_select_members" ON public.group_guests;
CREATE POLICY "group_guests_select_members"
  ON public.group_guests FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_guests.group_id
        AND gm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "group_guests_insert_members" ON public.group_guests;
CREATE POLICY "group_guests_insert_members"
  ON public.group_guests FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_guests.group_id
        AND gm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "group_guests_delete_members" ON public.group_guests;
CREATE POLICY "group_guests_delete_members"
  ON public.group_guests FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_guests.group_id
        AND gm.user_id = auth.uid()
    )
  );

GRANT ALL ON TABLE public.group_guests TO authenticated, service_role;

-- 3. Mở rộng group_expenses cho phép thành viên ảo làm người ứng tiền (paid_by_guest_id)
ALTER TABLE public.group_expenses
  ALTER COLUMN paid_by DROP NOT NULL;

ALTER TABLE public.group_expenses
  ADD COLUMN IF NOT EXISTS paid_by_guest_id UUID REFERENCES public.group_guests(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_group_expenses_paid_by_guest
  ON public.group_expenses (paid_by_guest_id)
  WHERE paid_by_guest_id IS NOT NULL;

-- 4. Mở rộng group_expense_splits cho phép chia tiền cho thành viên ảo (guest_id)
ALTER TABLE public.group_expense_splits
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.group_expense_splits
  ADD COLUMN IF NOT EXISTS guest_id UUID REFERENCES public.group_guests(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_group_expense_splits_expense_guest
  ON public.group_expense_splits (expense_id, guest_id)
  WHERE guest_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_group_expense_splits_guest_id
  ON public.group_expense_splits (guest_id)
  WHERE guest_id IS NOT NULL;

-- 5. Mở rộng group_settlements cho phép tất toán 1 chạm liên quan thành viên ảo
ALTER TABLE public.group_settlements
  ALTER COLUMN from_user_id DROP NOT NULL;

ALTER TABLE public.group_settlements
  ALTER COLUMN to_user_id DROP NOT NULL;

ALTER TABLE public.group_settlements
  ADD COLUMN IF NOT EXISTS from_guest_id UUID REFERENCES public.group_guests(id) ON DELETE CASCADE;

ALTER TABLE public.group_settlements
  ADD COLUMN IF NOT EXISTS to_guest_id UUID REFERENCES public.group_guests(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_group_settlements_from_guest
  ON public.group_settlements (from_guest_id)
  WHERE from_guest_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_group_settlements_to_guest
  ON public.group_settlements (to_guest_id)
  WHERE to_guest_id IS NOT NULL;
