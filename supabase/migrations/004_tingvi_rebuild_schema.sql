-- =============================================================================
-- TingVí Rebuild - Consolidated Schema Migration (Singapore)
-- Migration: 004_tingvi_rebuild_schema.sql
--
-- Đồng bộ đầy đủ 100% bảng, cột bổ sung, index, trigger, RLS policy,
-- Storage bucket và quyền GRANT sau 003_group_notification_idempotency.sql,
-- bao gồm gói Rebuild (Persona, Financial Goal, Dynamic Wallet Budget,
-- Variable Bills, Reward Redemptions, Group Fund & Expenses).
-- Viết idempotent an toàn chạy lại nhiều lần.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. CỘT BỔ SUNG TRÊN public.profiles
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS default_remind_days INT NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS cover_theme TEXT NOT NULL DEFAULT 'emerald',
  ADD COLUMN IF NOT EXISTS share_bank_in_groups BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ting_coins INT NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS equipped_hat TEXT,
  ADD COLUMN IF NOT EXISTS equipped_eyewear TEXT,
  ADD COLUMN IF NOT EXISTS equipped_accessory TEXT,
  ADD COLUMN IF NOT EXISTS sound_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS last_coin_reward_date DATE,
  ADD COLUMN IF NOT EXISTS daily_coin_earned INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS streak_freezes INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_pro_freeze_grant_month TEXT,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mascot_affection INT NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS last_petted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS user_persona TEXT NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS financial_goal TEXT NOT NULL DEFAULT 'control_spending',
  ADD COLUMN IF NOT EXISTS budget_mode TEXT NOT NULL DEFAULT 'wallet_dynamic',
  ADD COLUMN IF NOT EXISTS cycle_type TEXT NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS cycle_start_day INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS excel_export_credits INT NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_referral_code_unique
  ON public.profiles (referral_code)
  WHERE referral_code IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. NHÓM CHUNG, QUỸ NHÓM & CHI TIÊU NHÓM
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'home',
  invite_code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  group_mode TEXT NOT NULL DEFAULT 'split',
  fund_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  low_fund_threshold NUMERIC(14, 2) NOT NULL DEFAULT 500000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS group_mode TEXT NOT NULL DEFAULT 'split',
  ADD COLUMN IF NOT EXISTS fund_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS low_fund_threshold NUMERIC(14, 2) NOT NULL DEFAULT 500000;

CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_group_members_group_user UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.group_item_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.recurring_items(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_group_contributions_item_user_due UNIQUE (item_id, user_id, due_date)
);

CREATE TABLE IF NOT EXISTS public.group_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  paid_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL DEFAULT 'split_bill',
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'food',
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount > 0),
  split_method TEXT NOT NULL DEFAULT 'equal',
  note TEXT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES public.group_expenses(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  share_amount NUMERIC(14, 2) NOT NULL CHECK (share_amount >= 0),
  is_settled BOOLEAN NOT NULL DEFAULT false,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_group_members_user_id
  ON public.group_members (user_id);

CREATE INDEX IF NOT EXISTS idx_group_members_group_id
  ON public.group_members (group_id);

CREATE INDEX IF NOT EXISTS idx_group_contributions_item_due
  ON public.group_item_contributions (item_id, due_date);

CREATE INDEX IF NOT EXISTS idx_group_expenses_group_date
  ON public.group_expenses (group_id, expense_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_group_expense_splits_expense_id
  ON public.group_expense_splits (expense_id);

CREATE INDEX IF NOT EXISTS idx_group_expense_splits_user_settled
  ON public.group_expense_splits (group_id, user_id, is_settled);

CREATE INDEX IF NOT EXISTS idx_group_settlements_group_status
  ON public.group_settlements (group_id, status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. VÍ TIỀN & SỔ CHI TIÊU HẰNG NGÀY (wallets, transactions)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'cash' CHECK (type IN ('cash', 'bank', 'ewallet', 'other')),
  balance BIGINT NOT NULL DEFAULT 0,
  icon TEXT NOT NULL DEFAULT 'wallet',
  color TEXT NOT NULL DEFAULT 'emerald',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallets_user_id
  ON public.wallets (user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL DEFAULT 'other',
  note TEXT NOT NULL DEFAULT '',
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  group_expense_id UUID REFERENCES public.group_expenses(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS group_expense_id UUID REFERENCES public.group_expenses(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_occurred
  ON public.transactions (user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_wallet_id
  ON public.transactions (wallet_id);

-- -----------------------------------------------------------------------------
-- 4. CỘT BỔ SUNG TRÊN public.recurring_items
-- -----------------------------------------------------------------------------
ALTER TABLE public.recurring_items
  ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sinking_saved_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS default_wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_variable_amount BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_paid_amount NUMERIC(14, 2);

CREATE INDEX IF NOT EXISTS idx_recurring_items_group_id
  ON public.recurring_items (group_id)
  WHERE group_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 5. ỐNG HEO MỤC TIÊU (piggy_banks, piggy_logs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.piggy_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount BIGINT NOT NULL CHECK (target_amount > 0),
  current_amount BIGINT NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  icon TEXT NOT NULL DEFAULT 'piggy',
  color TEXT NOT NULL DEFAULT 'pink',
  cover_url TEXT,
  deadline_date DATE,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_piggy_banks_user_id
  ON public.piggy_banks (user_id, is_completed, created_at DESC);

CREATE TABLE IF NOT EXISTS public.piggy_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  piggy_bank_id UUID NOT NULL REFERENCES public.piggy_banks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  amount BIGINT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_piggy_logs_piggy_id
  ON public.piggy_logs (piggy_bank_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 6. TỦ ĐỒ BÉ VÍ, HŨ CHI TIÊU, NHIỆM VỤ, ĐỔI QUÀ & GIỚI THIỆU BẠN BÈ
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mascot_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_mascot_inventory_user_item UNIQUE (user_id, item_key)
);

CREATE TABLE IF NOT EXISTS public.category_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  monthly_limit BIGINT NOT NULL CHECK (monthly_limit > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_category_budgets_user_cat UNIQUE (user_id, category)
);

CREATE TABLE IF NOT EXISTS public.quest_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  quest_key TEXT NOT NULL,
  reward_coins INT NOT NULL DEFAULT 10,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_quest_claims_user_date_key UNIQUE (user_id, claim_date, quest_key)
);

CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_code TEXT NOT NULL,
  points_spent INT NOT NULL CHECK (points_spent >= 0),
  reward_label TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reward_redemptions_user_created
  ON public.reward_redemptions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_coins INT NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_referrals_referred_id UNIQUE (referred_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id
  ON public.referrals (referrer_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. TINGVÍ PRO: ĐƠN THANH TOÁN & MÃ ƯU ĐÃI
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pro_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL DEFAULT 'pro_month',
  plan_type TEXT NOT NULL DEFAULT 'monthly',
  original_amount BIGINT,
  discount_amount BIGINT NOT NULL DEFAULT 0,
  voucher_code TEXT,
  amount INT NOT NULL CHECK (amount >= 0),
  transfer_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed_by_user', 'approved', 'rejected')),
  user_note TEXT,
  admin_note TEXT,
  user_marked_paid_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.pro_orders
  ADD COLUMN IF NOT EXISTS plan_type TEXT NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS original_amount BIGINT,
  ADD COLUMN IF NOT EXISTS discount_amount BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS voucher_code TEXT,
  ADD COLUMN IF NOT EXISTS user_marked_paid_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_pro_orders_user_created
  ON public.pro_orders (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pro_orders_status_created
  ON public.pro_orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.pro_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('percent', 'fixed', 'free_days')),
  value INT NOT NULL CHECK (value > 0),
  max_uses INT NOT NULL DEFAULT 100 CHECK (max_uses > 0),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pro_voucher_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_id UUID NOT NULL REFERENCES public.pro_vouchers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_pro_voucher_redemptions_voucher_user UNIQUE (voucher_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 8. GHIM CHI 1 CHẠM, SỔ VAY NỢ & THÔNG BÁO TOÀN APP
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quick_pins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL DEFAULT 'food',
  type TEXT NOT NULL DEFAULT 'expense' CHECK (type IN ('expense', 'income')),
  wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  emoji TEXT NOT NULL DEFAULT '☕',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quick_pins_user_sort
  ON public.quick_pins (user_id, sort_order ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS public.personal_debts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('lent', 'borrowed')),
  person_name TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL DEFAULT '',
  due_date DATE,
  wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  is_settled BOOLEAN NOT NULL DEFAULT false,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_personal_debts_user_settled
  ON public.personal_debts (user_id, is_settled, created_at DESC);

CREATE TABLE IF NOT EXISTS public.app_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  cta_label TEXT,
  cta_href TEXT,
  tone TEXT NOT NULL DEFAULT 'mint' CHECK (tone IN ('cream', 'mint', 'pink')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_announcements_active_updated
  ON public.app_announcements (is_active, updated_at DESC);

-- -----------------------------------------------------------------------------
-- 9. TRIGGERS TỰ ĐỘNG CẬP NHẬT updated_at
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_groups_set_updated_at ON public.groups;
CREATE TRIGGER trg_groups_set_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_wallets_set_updated_at ON public.wallets;
CREATE TRIGGER trg_wallets_set_updated_at
  BEFORE UPDATE ON public.wallets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_piggy_banks_set_updated_at ON public.piggy_banks;
CREATE TRIGGER trg_piggy_banks_set_updated_at
  BEFORE UPDATE ON public.piggy_banks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_category_budgets_set_updated_at ON public.category_budgets;
CREATE TRIGGER trg_category_budgets_set_updated_at
  BEFORE UPDATE ON public.category_budgets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_pro_orders_set_updated_at ON public.pro_orders;
CREATE TRIGGER trg_pro_orders_set_updated_at
  BEFORE UPDATE ON public.pro_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_app_announcements_set_updated_at ON public.app_announcements;
CREATE TRIGGER trg_app_announcements_set_updated_at
  BEFORE UPDATE ON public.app_announcements
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) & POLICIES AN TOÀN CHẠY LẠI
-- -----------------------------------------------------------------------------
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_item_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.piggy_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.piggy_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mascot_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_voucher_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quick_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_announcements ENABLE ROW LEVEL SECURITY;

-- groups & members & group expenses
DROP POLICY IF EXISTS "groups_select_member" ON public.groups;
CREATE POLICY "groups_select_member"
  ON public.groups FOR SELECT TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = id AND gm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "group_members_select_own" ON public.group_members;
CREATE POLICY "group_members_select_own"
  ON public.group_members FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "group_contributions_select_member" ON public.group_item_contributions;
CREATE POLICY "group_contributions_select_member"
  ON public.group_item_contributions FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_id AND gm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "group_expenses_select_member" ON public.group_expenses;
CREATE POLICY "group_expenses_select_member"
  ON public.group_expenses FOR SELECT TO authenticated
  USING (
    paid_by = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_id AND gm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "group_expense_splits_select_member" ON public.group_expense_splits;
CREATE POLICY "group_expense_splits_select_member"
  ON public.group_expense_splits FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_id AND gm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "group_settlements_select_member" ON public.group_settlements;
CREATE POLICY "group_settlements_select_member"
  ON public.group_settlements FOR SELECT TO authenticated
  USING (
    from_user_id = (SELECT auth.uid())
    OR to_user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_id AND gm.user_id = (SELECT auth.uid())
    )
  );

-- wallets & transactions
DROP POLICY IF EXISTS "wallets_all_own" ON public.wallets;
CREATE POLICY "wallets_all_own"
  ON public.wallets FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "transactions_all_own" ON public.transactions;
CREATE POLICY "transactions_all_own"
  ON public.transactions FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- piggy_banks & piggy_logs
DROP POLICY IF EXISTS "piggy_banks_all_own" ON public.piggy_banks;
CREATE POLICY "piggy_banks_all_own"
  ON public.piggy_banks FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "piggy_logs_all_own" ON public.piggy_logs;
CREATE POLICY "piggy_logs_all_own"
  ON public.piggy_logs FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- mascot_inventory, category_budgets, quest_claims, reward_redemptions
DROP POLICY IF EXISTS "mascot_inventory_all_own" ON public.mascot_inventory;
CREATE POLICY "mascot_inventory_all_own"
  ON public.mascot_inventory FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "category_budgets_all_own" ON public.category_budgets;
CREATE POLICY "category_budgets_all_own"
  ON public.category_budgets FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "quest_claims_all_own" ON public.quest_claims;
CREATE POLICY "quest_claims_all_own"
  ON public.quest_claims FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "reward_redemptions_select_own" ON public.reward_redemptions;
CREATE POLICY "reward_redemptions_select_own"
  ON public.reward_redemptions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- referrals
DROP POLICY IF EXISTS "referrals_select_participant" ON public.referrals;
CREATE POLICY "referrals_select_participant"
  ON public.referrals FOR SELECT TO authenticated
  USING (
    referrer_id = (SELECT auth.uid())
    OR referred_id = (SELECT auth.uid())
  );

-- pro_orders & pro_voucher_redemptions
DROP POLICY IF EXISTS "pro_orders_select_own" ON public.pro_orders;
CREATE POLICY "pro_orders_select_own"
  ON public.pro_orders FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "pro_voucher_redemptions_select_own" ON public.pro_voucher_redemptions;
CREATE POLICY "pro_voucher_redemptions_select_own"
  ON public.pro_voucher_redemptions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- quick_pins & personal_debts
DROP POLICY IF EXISTS "quick_pins_all_own" ON public.quick_pins;
CREATE POLICY "quick_pins_all_own"
  ON public.quick_pins FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "personal_debts_all_own" ON public.personal_debts;
CREATE POLICY "personal_debts_all_own"
  ON public.personal_debts FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- app_announcements
DROP POLICY IF EXISTS "app_announcements_select_active" ON public.app_announcements;
CREATE POLICY "app_announcements_select_active"
  ON public.app_announcements FOR SELECT TO authenticated
  USING (is_active = true);

-- -----------------------------------------------------------------------------
-- 11. STORAGE BUCKET AVATARS
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_own_write" ON storage.objects;
CREATE POLICY "avatars_own_write"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "avatars_own_update" ON storage.objects;
CREATE POLICY "avatars_own_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "avatars_own_delete" ON storage.objects;
CREATE POLICY "avatars_own_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- -----------------------------------------------------------------------------
-- 12. QUYỀN GRANT CHO authenticated & service_role
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
