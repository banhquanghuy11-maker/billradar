-- Protect profile entitlements and serialize every spin against shared reward budgets.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.profiles TO service_role;
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.reward_payout_requests FROM anon, authenticated;
GRANT SELECT ON TABLE public.reward_payout_requests TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.reward_payout_requests TO service_role;
DROP POLICY IF EXISTS "reward_payout_requests_insert_own"
  ON public.reward_payout_requests;

CREATE OR REPLACE FUNCTION public.spin_wheel_atomic(
  p_user_id UUID,
  p_prize_id UUID,
  p_prize_code TEXT,
  p_prize_name TEXT,
  p_reward_type TEXT,
  p_reward_value INTEGER,
  p_streak_freeze_cap INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_vn_now TIMESTAMP;
  v_today DATE;
  v_month_start DATE;
  v_next_month_start DATE;
  v_week_start DATE;
  v_next_week_start DATE;
  v_settings public.reward_economy_settings%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_prize public.wheel_prizes%ROWTYPE;
  v_prize_exists BOOLEAN := false;
  v_is_real BOOLEAN;
  v_effective_budget BIGINT;
  v_pro_revenue BIGINT := 0;
  v_month_used BIGINT := 0;
  v_week_used BIGINT := 0;
  v_active_days INTEGER := 0;
  v_real_wins INTEGER := 0;
  v_spins_today INTEGER := 0;
  v_spin_cost INTEGER;
  v_daily_limit INTEGER;
  v_reward_value INTEGER;
  v_coins_after INTEGER;
  v_freezes_after INTEGER;
  v_pro_expires_at TIMESTAMPTZ;
  v_remaining_stock INTEGER;
  v_spin_id UUID;
  v_prize_type TEXT;
  v_prize_code TEXT;
  v_prize_name TEXT;
  v_prize_id UUID;
BEGIN
  -- This singleton row serializes spins across users so no two requests can
  -- reserve the same remaining monthly or weekly payout budget.
  SELECT * INTO v_settings
  FROM public.reward_economy_settings
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reward economy settings are not configured';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'profile_not_found');
  END IF;

  v_vn_now := v_now AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_today := v_vn_now::DATE;
  v_month_start := date_trunc('month', v_vn_now)::DATE;
  v_next_month_start := (v_month_start + INTERVAL '1 month')::DATE;
  v_week_start := v_today - (extract(isodow FROM v_today)::INTEGER - 1);
  v_next_week_start := v_week_start + 7;
  v_spin_cost := GREATEST(1, v_settings.wheel_spin_cost);
  v_daily_limit := GREATEST(1, v_settings.wheel_max_daily_spins);

  SELECT count(*)::INTEGER INTO v_spins_today
  FROM public.wheel_spins
  WHERE user_id = p_user_id AND spin_date = v_today;

  IF v_spins_today >= v_daily_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'daily_limit');
  END IF;

  IF COALESCE(v_profile.ting_coins, 0) < v_spin_cost THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_points');
  END IF;

  v_prize_type := p_reward_type;
  v_prize_code := p_prize_code;
  v_prize_name := p_prize_name;
  v_prize_value := GREATEST(0, COALESCE(p_reward_value, 0));
  v_prize_id := p_prize_id;
  v_remaining_stock := NULL;

  IF p_prize_id IS NOT NULL THEN
    SELECT * INTO v_prize
    FROM public.wheel_prizes
    WHERE id = p_prize_id
    FOR UPDATE;

    IF NOT FOUND OR NOT v_prize.is_active THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    IF v_prize.code IS DISTINCT FROM p_prize_code
      OR v_prize.name IS DISTINCT FROM p_prize_name
      OR v_prize.reward_type IS DISTINCT FROM p_reward_type
      OR v_prize.reward_value IS DISTINCT FROM p_reward_value
    THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    v_prize_exists := true;
    v_prize_type := v_prize.reward_type;
    v_prize_code := v_prize.code;
    v_prize_name := v_prize.name;
    v_prize_value := GREATEST(0, v_prize.reward_value);
    v_remaining_stock := v_prize.remaining_stock;
  END IF;

  v_is_real := v_prize_type IN ('cash_bank', 'phone_card');

  IF v_is_real THEN
    IF NOT v_prize_exists THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    IF v_prize.remaining_stock IS NOT NULL AND v_prize.remaining_stock <= 0 THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'prize_unavailable');
    END IF;

    SELECT count(*)::INTEGER INTO v_real_wins
    FROM public.wheel_spins
    WHERE user_id = p_user_id
      AND requires_payout = true
      AND spin_date >= v_month_start
      AND spin_date < v_next_month_start;

    SELECT count(DISTINCT (occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE)::INTEGER
    INTO v_active_days
    FROM public.transactions
    WHERE user_id = p_user_id
      AND category IS DISTINCT FROM 'balance_adjustment'
      AND occurred_at >= v_now - INTERVAL '30 days';

    IF v_real_wins >= 1 OR v_active_days < 7 THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'real_prize_not_eligible');
    END IF;

    IF v_settings.emergency_pause_cash_prizes THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'budget');
    END IF;

    SELECT COALESCE(sum(
      GREATEST(0, amount)
    ), 0)::BIGINT INTO v_pro_revenue
    FROM public.pro_orders
    WHERE status IN ('approved', 'completed')
      AND (
        CASE
          WHEN status = 'completed' THEN COALESCE(updated_at, approved_at, created_at)
          ELSE COALESCE(approved_at, updated_at, created_at)
        END AT TIME ZONE 'Asia/Ho_Chi_Minh'
      )::DATE >= v_month_start
      AND (
        CASE
          WHEN status = 'completed' THEN COALESCE(updated_at, approved_at, created_at)
          ELSE COALESCE(approved_at, updated_at, created_at)
        END AT TIME ZONE 'Asia/Ho_Chi_Minh'
      )::DATE < v_next_month_start;

    WITH payout_totals AS (
      SELECT
        COALESCE(sum(amount) FILTER (
          WHERE status IN ('pending', 'completed')
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE >= v_month_start
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE < v_next_month_start
        ), 0)::BIGINT AS month_total,
        COALESCE(sum(amount) FILTER (
          WHERE status IN ('pending', 'completed')
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE >= v_week_start
            AND (
              CASE
                WHEN status = 'completed' THEN COALESCE(processed_at, created_at)
                ELSE created_at
              END AT TIME ZONE 'Asia/Ho_Chi_Minh'
            )::DATE < v_next_week_start
        ), 0)::BIGINT AS week_total
      FROM public.reward_payout_requests
    ),
    unclaimed_totals AS (
      SELECT
        COALESCE(sum(reward_value) FILTER (
          WHERE spin_date >= v_month_start AND spin_date < v_next_month_start
        ), 0)::BIGINT AS month_total,
        COALESCE(sum(reward_value) FILTER (
          WHERE spin_date >= v_week_start AND spin_date < v_next_week_start
        ), 0)::BIGINT AS week_total
      FROM public.wheel_spins ws
      WHERE ws.requires_payout = true
        AND NOT EXISTS (
          SELECT 1
          FROM public.reward_payout_requests rpr
          WHERE rpr.spin_id = ws.id
        )
    )
    SELECT payout_totals.month_total + unclaimed_totals.month_total,
           payout_totals.week_total + unclaimed_totals.week_total
    INTO v_month_used, v_week_used
    FROM payout_totals, unclaimed_totals;
    v_effective_budget := LEAST(
      50000,
      GREATEST(0, v_settings.monthly_budget_vnd),
      GREATEST(0, v_settings.seed_budget_vnd)
        + floor(
          GREATEST(0, v_pro_revenue)
          * LEAST(100, GREATEST(0, v_settings.revenue_share_percent)) / 100.0
        )::BIGINT
    );

    IF v_month_used + v_prize_value > v_effective_budget
      OR (
        v_settings.weekly_cap_vnd > 0
        AND v_week_used + v_prize_value > v_settings.weekly_cap_vnd
      )
    THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'budget');
    END IF;
  END IF;

  IF v_prize_exists AND v_prize.remaining_stock IS NOT NULL THEN
    UPDATE public.wheel_prizes
    SET remaining_stock = remaining_stock - 1,
        updated_at = v_now
    WHERE id = v_prize.id;
    v_remaining_stock := v_prize.remaining_stock - 1;
  END IF;

  v_coins_after := v_profile.ting_coins - v_spin_cost;
  IF v_prize_type = 'points' THEN
    v_coins_after := v_coins_after + v_prize_value;
  END IF;

  v_freezes_after := COALESCE(v_profile.streak_freezes, 1);
  IF v_prize_type = 'shield' THEN
    v_freezes_after := LEAST(
      GREATEST(0, p_streak_freeze_cap),
      v_freezes_after + v_prize_value
    );
  END IF;

  v_pro_expires_at := v_profile.pro_expires_at;
  IF v_prize_type = 'pro_days' AND v_prize_value > 0 THEN
    v_pro_expires_at := GREATEST(v_now, COALESCE(v_profile.pro_expires_at, v_now))
      + make_interval(days => v_prize_value);
  END IF;

  INSERT INTO public.wheel_spins (
    user_id,
    prize_id,
    prize_code,
    prize_name,
    reward_type,
    reward_value,
    cost_points,
    spin_date,
    requires_payout
  ) VALUES (
    p_user_id,
    v_prize_id,
    v_prize_code,
    v_prize_name,
    v_prize_type,
    CASE WHEN v_prize_type = 'miss' THEN 0 ELSE v_prize_value END,
    v_spin_cost,
    v_today,
    v_is_real
  )
  RETURNING id INTO v_spin_id;

  UPDATE public.profiles
  SET ting_coins = v_coins_after,
      streak_freezes = v_freezes_after,
      plan = CASE WHEN v_prize_type = 'pro_days' AND v_prize_value > 0 THEN 'pro' ELSE plan END,
      pro_expires_at = v_pro_expires_at,
      updated_at = v_now
  WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'spin_id', v_spin_id,
    'created_at', v_now,
    'ting_coins', v_coins_after,
    'streak_freezes', v_freezes_after,
    'pro_expires_at', v_pro_expires_at,
    'remaining_stock', v_remaining_stock,
    'spins_today', v_spins_today + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.spin_wheel_atomic(
  UUID, UUID, TEXT, TEXT, TEXT, INTEGER, INTEGER
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spin_wheel_atomic(
  UUID, UUID, TEXT, TEXT, TEXT, INTEGER, INTEGER
) TO service_role;
