-- =============================================================================
-- BillRadar - Initial Database Schema (Sprint 1)
-- Migration: 001_init_schema.sql
-- =============================================================================

-- Enable pgcrypto if not already enabled (gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. ENUM TYPES
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'item_type' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.item_type AS ENUM ('fixed_bill', 'subscription', 'trial');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'billing_cycle' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.billing_cycle AS ENUM ('weekly', 'monthly', 'quarterly', 'yearly', 'custom_days');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'item_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.item_status AS ENUM ('active', 'paused', 'cancelled');
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 2. TABLES
-- -----------------------------------------------------------------------------

-- 2.1 profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  monthly_budget_limit NUMERIC(14, 2) NOT NULL DEFAULT 5000000 CHECK (monthly_budget_limit >= 0),
  default_currency TEXT NOT NULL DEFAULT 'VND',
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  bank_bin TEXT,
  bank_account_no TEXT,
  bank_account_name TEXT,
  email_notifications BOOLEAN NOT NULL DEFAULT true,
  push_notifications BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.2 recurring_items
CREATE TABLE IF NOT EXISTS public.recurring_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  item_type public.item_type NOT NULL DEFAULT 'fixed_bill',
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  is_variable_amount BOOLEAN NOT NULL DEFAULT false,
  split_count INT NOT NULL DEFAULT 1 CHECK (split_count >= 1),
  billing_cycle public.billing_cycle NOT NULL DEFAULT 'monthly',
  custom_interval_days INT CHECK (custom_interval_days IS NULL OR custom_interval_days >= 1),
  anchor_day INT NOT NULL DEFAULT 1 CHECK (anchor_day >= 1 AND anchor_day <= 31),
  next_due_date DATE NOT NULL,
  remind_before_days INT NOT NULL DEFAULT 3 CHECK (remind_before_days >= 0),
  payment_source TEXT,
  auto_renew BOOLEAN NOT NULL DEFAULT true,
  cancel_url TEXT,
  status public.item_status NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_recurring_items_custom_interval CHECK (
    billing_cycle <> 'custom_days'
    OR (custom_interval_days IS NOT NULL AND custom_interval_days >= 1)
  )
);

-- 2.3 payment_logs
CREATE TABLE IF NOT EXISTS public.payment_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.recurring_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  paid_amount NUMERIC(14, 2) NOT NULL CHECK (paid_amount >= 0),
  my_share_amount NUMERIC(14, 2) NOT NULL CHECK (my_share_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  due_date_snapshot DATE NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note TEXT
);

-- 2.4 push_subscriptions
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.5 notification_logs
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.recurring_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  due_date_snapshot DATE NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('push', 'email')),
  days_before INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_notification_logs_idempotency UNIQUE (item_id, due_date_snapshot, channel, days_before)
);

-- -----------------------------------------------------------------------------
-- 3. INDEXES
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_recurring_items_user_status_due
  ON public.recurring_items (user_id, status, next_due_date);

CREATE INDEX IF NOT EXISTS idx_recurring_items_active_due
  ON public.recurring_items (next_due_date)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_recurring_items_user_type
  ON public.recurring_items (user_id, item_type);

CREATE INDEX IF NOT EXISTS idx_payment_logs_user_paid_at
  ON public.payment_logs (user_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_logs_item_id
  ON public.payment_logs (item_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_notification_logs_user_sent_at
  ON public.notification_logs (user_id, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_notification_logs_item_due
  ON public.notification_logs (item_id, due_date_snapshot);

-- -----------------------------------------------------------------------------
-- 4. FUNCTIONS & TRIGGERS
-- -----------------------------------------------------------------------------

-- Automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_recurring_items_set_updated_at ON public.recurring_items;
CREATE TRIGGER trg_recurring_items_set_updated_at
  BEFORE UPDATE ON public.recurring_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a profile row when a new auth.users record is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    NULLIF(
      TRIM(
        COALESCE(
          NEW.raw_user_meta_data ->> 'full_name',
          NEW.raw_user_meta_data ->> 'name',
          ''
        )
      ),
      ''
    )
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- 5.1 profiles policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own"
  ON public.profiles FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = id);

-- 5.2 recurring_items policies
DROP POLICY IF EXISTS "recurring_items_select_own" ON public.recurring_items;
CREATE POLICY "recurring_items_select_own"
  ON public.recurring_items FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "recurring_items_insert_own" ON public.recurring_items;
CREATE POLICY "recurring_items_insert_own"
  ON public.recurring_items FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "recurring_items_update_own" ON public.recurring_items;
CREATE POLICY "recurring_items_update_own"
  ON public.recurring_items FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "recurring_items_delete_own" ON public.recurring_items;
CREATE POLICY "recurring_items_delete_own"
  ON public.recurring_items FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 5.3 payment_logs policies
DROP POLICY IF EXISTS "payment_logs_select_own" ON public.payment_logs;
CREATE POLICY "payment_logs_select_own"
  ON public.payment_logs FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "payment_logs_insert_own" ON public.payment_logs;
CREATE POLICY "payment_logs_insert_own"
  ON public.payment_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM public.recurring_items ri
      WHERE ri.id = item_id
        AND ri.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "payment_logs_update_own" ON public.payment_logs;
CREATE POLICY "payment_logs_update_own"
  ON public.payment_logs FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "payment_logs_delete_own" ON public.payment_logs;
CREATE POLICY "payment_logs_delete_own"
  ON public.payment_logs FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 5.4 push_subscriptions policies
DROP POLICY IF EXISTS "push_subscriptions_select_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_select_own"
  ON public.push_subscriptions FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "push_subscriptions_insert_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_insert_own"
  ON public.push_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "push_subscriptions_update_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_update_own"
  ON public.push_subscriptions FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "push_subscriptions_delete_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_delete_own"
  ON public.push_subscriptions FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 5.5 notification_logs policies
DROP POLICY IF EXISTS "notification_logs_select_own" ON public.notification_logs;
CREATE POLICY "notification_logs_select_own"
  ON public.notification_logs FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "notification_logs_insert_own" ON public.notification_logs;
CREATE POLICY "notification_logs_insert_own"
  ON public.notification_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM public.recurring_items ri
      WHERE ri.id = item_id
        AND ri.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "notification_logs_update_own" ON public.notification_logs;
CREATE POLICY "notification_logs_update_own"
  ON public.notification_logs FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "notification_logs_delete_own" ON public.notification_logs;
CREATE POLICY "notification_logs_delete_own"
  ON public.notification_logs FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);
