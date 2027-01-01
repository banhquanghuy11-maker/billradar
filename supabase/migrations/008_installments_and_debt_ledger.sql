-- Installment plans and partial-payment ledgers.
ALTER TABLE public.personal_debts
  ADD COLUMN IF NOT EXISTS paid_amount BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS creditor_bank_bin TEXT,
  ADD COLUMN IF NOT EXISTS creditor_bank_account_no TEXT,
  ADD COLUMN IF NOT EXISTS creditor_bank_account_name TEXT;

UPDATE public.personal_debts
SET paid_amount = amount
WHERE is_settled = true AND paid_amount = 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'personal_debts_paid_amount_nonnegative'
      AND conrelid = 'public.personal_debts'::regclass
  ) THEN
    ALTER TABLE public.personal_debts
      ADD CONSTRAINT personal_debts_paid_amount_nonnegative
      CHECK (paid_amount >= 0);
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('vehicle', 'phone', 'electronics', 'credit_card', 'other')),
  creditor_name TEXT,
  amount BIGINT NOT NULL CHECK (amount > 0),
  total_periods INTEGER NOT NULL CHECK (total_periods > 0),
  paid_periods INTEGER NOT NULL DEFAULT 0
    CHECK (paid_periods >= 0 AND paid_periods <= total_periods),
  due_day SMALLINT NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  next_due_date DATE,
  include_in_daily_limit BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_installments_user_status_due
  ON public.installments (user_id, status, next_due_date);

CREATE TABLE IF NOT EXISTS public.installment_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  installment_id UUID NOT NULL REFERENCES public.installments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start INTEGER NOT NULL CHECK (period_start > 0),
  period_end INTEGER NOT NULL CHECK (period_end >= period_start),
  periods_count INTEGER NOT NULL CHECK (periods_count > 0),
  expected_amount BIGINT NOT NULL CHECK (expected_amount > 0),
  actual_amount BIGINT NOT NULL CHECK (actual_amount > 0),
  paid_at DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT NOT NULL DEFAULT '',
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_installment_payments_user_plan_date
  ON public.installment_payments (user_id, installment_id, paid_at DESC);

CREATE TABLE IF NOT EXISTS public.debt_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  debt_id UUID NOT NULL REFERENCES public.personal_debts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_debt_payments_user_debt_date
  ON public.debt_payments (user_id, debt_id, paid_at DESC);

CREATE TABLE IF NOT EXISTS public.financial_reminder_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_type TEXT NOT NULL CHECK (reminder_type IN ('installment', 'debt')),
  obligation_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('push', 'email')),
  days_before INTEGER NOT NULL CHECK (days_before IN (0, 3)),
  status TEXT NOT NULL DEFAULT 'pending',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_financial_reminder_logs_idempotency
    UNIQUE (reminder_type, obligation_id, user_id, due_date, channel, days_before)
);

CREATE INDEX IF NOT EXISTS idx_financial_reminder_logs_user_sent
  ON public.financial_reminder_logs (user_id, sent_at DESC);

ALTER TABLE public.installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.installment_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_reminder_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "installments_owner_all" ON public.installments;
CREATE POLICY "installments_owner_all"
  ON public.installments FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "installment_payments_owner_all" ON public.installment_payments;
CREATE POLICY "installment_payments_owner_all"
  ON public.installment_payments FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "debt_payments_owner_all" ON public.debt_payments;
CREATE POLICY "debt_payments_owner_all"
  ON public.debt_payments FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "financial_reminder_logs_owner_all" ON public.financial_reminder_logs;
CREATE POLICY "financial_reminder_logs_owner_all"
  ON public.financial_reminder_logs FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP TRIGGER IF EXISTS trg_installments_set_updated_at ON public.installments;
CREATE TRIGGER trg_installments_set_updated_at
  BEFORE UPDATE ON public.installments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.record_installment_payment(
  p_user_id UUID,
  p_installment_id UUID,
  p_mode TEXT,
  p_periods_count INTEGER,
  p_actual_amount BIGINT,
  p_wallet_id UUID,
  p_note TEXT,
  p_paid_at DATE,
  p_next_due_date DATE
) RETURNS UUID
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_installment public.installments%ROWTYPE;
  v_periods INTEGER;
  v_period_start INTEGER;
  v_period_end INTEGER;
  v_expected_amount BIGINT;
  v_actual_amount BIGINT;
  v_transaction_id UUID;
  v_payment_id UUID;
  v_wallet_balance BIGINT;
  v_category TEXT;
BEGIN
  SELECT * INTO v_installment
  FROM public.installments
  WHERE id = p_installment_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_installment.status <> 'active' THEN
    RAISE EXCEPTION 'Khoản góp không còn hoạt động.';
  END IF;

  IF p_mode = 'settle_all' THEN
    v_periods := v_installment.total_periods - v_installment.paid_periods;
  ELSIF p_mode = 'single' THEN
    v_periods := 1;
  ELSIF p_mode = 'multi' THEN
    v_periods := p_periods_count;
  ELSE
    RAISE EXCEPTION 'Chế độ thanh toán không hợp lệ.';
  END IF;

  IF v_periods < 1 OR v_periods > v_installment.total_periods - v_installment.paid_periods THEN
    RAISE EXCEPTION 'Số kỳ thanh toán vượt quá số kỳ còn lại.';
  END IF;

  v_period_start := v_installment.paid_periods + 1;
  v_period_end := v_installment.paid_periods + v_periods;
  v_expected_amount := v_installment.amount * v_periods;
  v_actual_amount := COALESCE(p_actual_amount, v_expected_amount);
  IF v_actual_amount <= 0 THEN
    RAISE EXCEPTION 'Số tiền thanh toán phải lớn hơn 0.';
  END IF;

  IF p_wallet_id IS NOT NULL THEN
    UPDATE public.wallets
    SET balance = balance - v_actual_amount, updated_at = NOW()
    WHERE id = p_wallet_id AND user_id = p_user_id
    RETURNING balance INTO v_wallet_balance;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Không tìm thấy Ví đã chọn.';
    END IF;

    v_category := CASE v_installment.category
      WHEN 'vehicle' THEN 'transport'
      WHEN 'phone' THEN 'other'
      WHEN 'electronics' THEN 'shopping'
      ELSE 'other'
    END;
    INSERT INTO public.transactions (user_id, wallet_id, type, amount, category, note)
    VALUES (
      p_user_id,
      p_wallet_id,
      'expense',
      v_actual_amount,
      v_category,
      'Đóng góp ' || v_installment.name || ' (Kỳ ' || v_period_start ||
        CASE WHEN v_periods = 1 THEN '' ELSE '-' || v_period_end END || '/' ||
        v_installment.total_periods || ')'
    )
    RETURNING id INTO v_transaction_id;
  END IF;

  INSERT INTO public.installment_payments (
    installment_id, user_id, period_start, period_end, periods_count,
    expected_amount, actual_amount, paid_at, note, transaction_id
  ) VALUES (
    v_installment.id, p_user_id, v_period_start, v_period_end, v_periods,
    v_expected_amount, v_actual_amount, COALESCE(p_paid_at, CURRENT_DATE),
    COALESCE(p_note, ''), v_transaction_id
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.installments
  SET paid_periods = v_period_end,
      status = CASE WHEN v_period_end >= total_periods THEN 'completed' ELSE 'active' END,
      next_due_date = CASE WHEN v_period_end >= total_periods THEN NULL ELSE p_next_due_date END,
      updated_at = NOW()
  WHERE id = v_installment.id AND user_id = p_user_id;

  RETURN v_payment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_debt_payment(
  p_user_id UUID,
  p_debt_id UUID,
  p_amount BIGINT,
  p_wallet_id UUID,
  p_note TEXT
) RETURNS UUID
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_debt public.personal_debts%ROWTYPE;
  v_transaction_id UUID;
  v_payment_id UUID;
  v_category TEXT;
BEGIN
  SELECT * INTO v_debt
  FROM public.personal_debts
  WHERE id = p_debt_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_debt.is_settled THEN
    RAISE EXCEPTION 'Khoản nợ không còn số dư cần thanh toán.';
  END IF;
  IF p_amount <= 0 OR p_amount > GREATEST(0, v_debt.amount - v_debt.paid_amount) THEN
    RAISE EXCEPTION 'Số tiền phải lớn hơn 0 và không vượt số dư còn lại.';
  END IF;

  IF p_wallet_id IS NOT NULL THEN
    PERFORM 1 FROM public.wallets
    WHERE id = p_wallet_id AND user_id = p_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Không tìm thấy Ví đã chọn.';
    END IF;

    v_category := CASE WHEN v_debt.direction = 'lent' THEN 'other_income' ELSE 'other' END;
    INSERT INTO public.transactions (user_id, wallet_id, type, amount, category, note)
    VALUES (
      p_user_id,
      p_wallet_id,
      CASE WHEN v_debt.direction = 'lent' THEN 'income' ELSE 'expense' END,
      p_amount,
      v_category,
      CASE WHEN v_debt.direction = 'lent' THEN 'Thu nợ từ ' ELSE 'Trả nợ cho ' END ||
        v_debt.person_name || CASE WHEN COALESCE(p_note, '') = '' THEN '' ELSE ' - ' || p_note END
    )
    RETURNING id INTO v_transaction_id;

    UPDATE public.wallets
    SET balance = balance + CASE WHEN v_debt.direction = 'lent' THEN p_amount ELSE -p_amount END,
        updated_at = NOW()
    WHERE id = p_wallet_id AND user_id = p_user_id;
  END IF;

  INSERT INTO public.debt_payments (
    debt_id, user_id, amount, wallet_id, transaction_id, note
  ) VALUES (p_debt_id, p_user_id, p_amount, p_wallet_id, v_transaction_id, COALESCE(p_note, ''))
  RETURNING id INTO v_payment_id;

  UPDATE public.personal_debts
  SET paid_amount = paid_amount + p_amount,
      is_settled = paid_amount + p_amount >= amount,
      settled_at = CASE WHEN paid_amount + p_amount >= amount THEN NOW() ELSE NULL END
  WHERE id = p_debt_id AND user_id = p_user_id;

  RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_installment_payment(UUID, UUID, TEXT, INTEGER, BIGINT, UUID, TEXT, DATE, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_debt_payment(UUID, UUID, BIGINT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_installment_payment(UUID, UUID, TEXT, INTEGER, BIGINT, UUID, TEXT, DATE, DATE) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_debt_payment(UUID, UUID, BIGINT, UUID, TEXT) TO service_role;
