export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ItemType = "fixed_bill" | "subscription" | "trial";

export type BillingCycle =
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "custom_days";

export type ItemStatus = "active" | "paused" | "cancelled";

export type NotificationChannel = "push" | "email";

export type GroupRole = "owner" | "member";

export type UserPlan = "free" | "pro";

export type ProPlanCode = "pro_month" | "pro_year" | "pro_lifetime";

export type ProPlanType = "monthly" | "yearly" | "lifetime";

export type ProVoucherDiscountType = "percent" | "fixed" | "free_days";

export type ProOrderStatus =
  | "pending"
  | "confirmed_by_user"
  | "approved"
  | "rejected";

export type WalletType = "cash" | "bank" | "ewallet" | "other";

export type TransactionType = "expense" | "income";

export type UserPersona = "student" | "worker" | "freelancer" | "family";

export type FinancialGoal =
  | "control_spending"
  | "save_goal"
  | "group_bills"
  | "simple_track";

export type BudgetMode = "wallet_dynamic" | "fixed_cap";

export type CycleType = "weekly" | "monthly";

export type GroupMode = "split" | "fund";

export type WheelRewardType =
  | "cash_bank"
  | "phone_card"
  | "pro_days"
  | "shield"
  | "points"
  | "miss";

export type PayoutType = "bank" | "phone_card";

export type PayoutStatus = "pending" | "completed" | "rejected";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          display_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          avatar_config: Json;
          unlocked_avatar_items: string[];
          cover_theme: string;
          share_bank_in_groups: boolean;
          monthly_budget_limit: number;
          default_currency: string;
          timezone: string;
          default_remind_days: number;
          bank_bin: string | null;
          bank_account_no: string | null;
          bank_account_name: string | null;
          email_notifications: boolean;
          push_notifications: boolean;
          reminder_hour: number;
          plan: string;
          pro_expires_at: string | null;
          pro_grace_used: boolean;
          ting_coins: number;
          minigame_last_played_date: string | null;
          equipped_hat: string | null;
          equipped_eyewear: string | null;
          equipped_accessory: string | null;
          sound_enabled: boolean;
          last_coin_reward_date: string | null;
          daily_coin_earned: number;
          streak_freezes: number;
          last_pro_freeze_grant_month: string | null;
          onboarding_completed: boolean;
          referral_code: string | null;
          referred_by: string | null;
          mascot_affection: number;
          last_petted_at: string | null;
          mascot_xp: number;
          mascot_stage: number;
          last_share_reward_date: string | null;
          user_persona: string;
          financial_goal: string;
          budget_mode: string;
          cycle_type: string;
          cycle_start_day: number;
          excel_export_credits: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          avatar_config?: Json;
          unlocked_avatar_items?: string[];
          cover_theme?: string;
          share_bank_in_groups?: boolean;
          monthly_budget_limit?: number;
          default_currency?: string;
          timezone?: string;
          default_remind_days?: number;
          bank_bin?: string | null;
          bank_account_no?: string | null;
          bank_account_name?: string | null;
          email_notifications?: boolean;
          push_notifications?: boolean;
          reminder_hour?: number;
          plan?: string;
          pro_expires_at?: string | null;
          pro_grace_used?: boolean;
          ting_coins?: number;
          minigame_last_played_date?: string | null;
          equipped_hat?: string | null;
          equipped_eyewear?: string | null;
          equipped_accessory?: string | null;
          sound_enabled?: boolean;
          last_coin_reward_date?: string | null;
          daily_coin_earned?: number;
          streak_freezes?: number;
          last_pro_freeze_grant_month?: string | null;
          onboarding_completed?: boolean;
          referral_code?: string | null;
          referred_by?: string | null;
          mascot_affection?: number;
          last_petted_at?: string | null;
          mascot_xp?: number;
          mascot_stage?: number;
          last_share_reward_date?: string | null;
          user_persona?: string;
          financial_goal?: string;
          budget_mode?: string;
          cycle_type?: string;
          cycle_start_day?: number;
          excel_export_credits?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          avatar_config?: Json;
          unlocked_avatar_items?: string[];
          cover_theme?: string;
          share_bank_in_groups?: boolean;
          monthly_budget_limit?: number;
          default_currency?: string;
          timezone?: string;
          default_remind_days?: number;
          bank_bin?: string | null;
          bank_account_no?: string | null;
          bank_account_name?: string | null;
          email_notifications?: boolean;
          push_notifications?: boolean;
          reminder_hour?: number;
          plan?: string;
          pro_expires_at?: string | null;
          pro_grace_used?: boolean;
          ting_coins?: number;
          minigame_last_played_date?: string | null;
          equipped_hat?: string | null;
          equipped_eyewear?: string | null;
          equipped_accessory?: string | null;
          sound_enabled?: boolean;
          last_coin_reward_date?: string | null;
          daily_coin_earned?: number;
          streak_freezes?: number;
          last_pro_freeze_grant_month?: string | null;
          onboarding_completed?: boolean;
          referral_code?: string | null;
          referred_by?: string | null;
          mascot_affection?: number;
          last_petted_at?: string | null;
          mascot_xp?: number;
          mascot_stage?: number;
          last_share_reward_date?: string | null;
          user_persona?: string;
          financial_goal?: string;
          budget_mode?: string;
          cycle_type?: string;
          cycle_start_day?: number;
          excel_export_credits?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recurring_items: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          category: string;
          item_type: ItemType;
          amount: number;
          currency: string;
          is_variable_amount: boolean;
          split_count: number;
          billing_cycle: BillingCycle;
          custom_interval_days: number | null;
          anchor_day: number;
          next_due_date: string;
          remind_before_days: number;
          payment_source: string | null;
          auto_renew: boolean;
          cancel_url: string | null;
          status: ItemStatus;
          notes: string | null;
          group_id: string | null;
          sinking_saved_amount: number;
          default_wallet_id: string | null;
          last_paid_amount: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          category: string;
          item_type?: ItemType;
          amount: number;
          currency?: string;
          is_variable_amount?: boolean;
          split_count?: number;
          billing_cycle?: BillingCycle;
          custom_interval_days?: number | null;
          anchor_day?: number;
          next_due_date: string;
          remind_before_days?: number;
          payment_source?: string | null;
          auto_renew?: boolean;
          cancel_url?: string | null;
          status?: ItemStatus;
          notes?: string | null;
          group_id?: string | null;
          sinking_saved_amount?: number;
          default_wallet_id?: string | null;
          last_paid_amount?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          category?: string;
          item_type?: ItemType;
          amount?: number;
          currency?: string;
          is_variable_amount?: boolean;
          split_count?: number;
          billing_cycle?: BillingCycle;
          custom_interval_days?: number | null;
          anchor_day?: number;
          next_due_date?: string;
          remind_before_days?: number;
          payment_source?: string | null;
          auto_renew?: boolean;
          cancel_url?: string | null;
          status?: ItemStatus;
          notes?: string | null;
          group_id?: string | null;
          sinking_saved_amount?: number;
          default_wallet_id?: string | null;
          last_paid_amount?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      payment_logs: {
        Row: {
          id: string;
          item_id: string;
          user_id: string;
          paid_amount: number;
          my_share_amount: number;
          currency: string;
          due_date_snapshot: string;
          paid_at: string;
          note: string | null;
        };
        Insert: {
          id?: string;
          item_id: string;
          user_id: string;
          paid_amount: number;
          my_share_amount: number;
          currency?: string;
          due_date_snapshot: string;
          paid_at?: string;
          note?: string | null;
        };
        Update: {
          id?: string;
          item_id?: string;
          user_id?: string;
          paid_amount?: number;
          my_share_amount?: number;
          currency?: string;
          due_date_snapshot?: string;
          paid_at?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payment_logs_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "recurring_items";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notification_logs: {
        Row: {
          id: string;
          item_id: string;
          user_id: string;
          due_date_snapshot: string;
          channel: NotificationChannel;
          days_before: number;
          status: string;
          sent_at: string;
        };
        Insert: {
          id?: string;
          item_id: string;
          user_id: string;
          due_date_snapshot: string;
          channel: NotificationChannel;
          days_before: number;
          status?: string;
          sent_at?: string;
        };
        Update: {
          id?: string;
          item_id?: string;
          user_id?: string;
          due_date_snapshot?: string;
          channel?: NotificationChannel;
          days_before?: number;
          status?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_logs_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "recurring_items";
            referencedColumns: ["id"];
          },
        ];
      };
      groups: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          icon: string;
          invite_code: string;
          created_by: string;
          group_mode: string;
          fund_balance: number;
          low_fund_threshold: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          icon?: string;
          invite_code: string;
          created_by: string;
          group_mode?: string;
          fund_balance?: number;
          low_fund_threshold?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          icon?: string;
          invite_code?: string;
          created_by?: string;
          group_mode?: string;
          fund_balance?: number;
          low_fund_threshold?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      group_members: {
        Row: {
          id: string;
          group_id: string;
          user_id: string;
          role: string;
          joined_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          user_id: string;
          role?: string;
          joined_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          user_id?: string;
          role?: string;
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_item_contributions: {
        Row: {
          id: string;
          item_id: string;
          group_id: string;
          user_id: string;
          due_date: string;
          amount: number;
          paid_at: string;
        };
        Insert: {
          id?: string;
          item_id: string;
          group_id: string;
          user_id: string;
          due_date: string;
          amount?: number;
          paid_at?: string;
        };
        Update: {
          id?: string;
          item_id?: string;
          group_id?: string;
          user_id?: string;
          due_date?: string;
          amount?: number;
          paid_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_item_contributions_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "recurring_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_item_contributions_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      pro_orders: {
        Row: {
          id: string;
          user_id: string;
          plan_code: string;
          plan_type: string | null;
          original_amount: number | null;
          discount_amount: number | null;
          voucher_code: string | null;
          amount: number;
          transfer_code: string;
          status: string;
          user_note: string | null;
          admin_note: string | null;
          user_marked_paid_at: string | null;
          approved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_code: string;
          plan_type?: string | null;
          original_amount?: number | null;
          discount_amount?: number | null;
          voucher_code?: string | null;
          amount: number;
          transfer_code: string;
          status?: string;
          user_note?: string | null;
          admin_note?: string | null;
          user_marked_paid_at?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          plan_code?: string;
          plan_type?: string | null;
          original_amount?: number | null;
          discount_amount?: number | null;
          voucher_code?: string | null;
          amount?: number;
          transfer_code?: string;
          status?: string;
          user_note?: string | null;
          admin_note?: string | null;
          user_marked_paid_at?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pro_vouchers: {
        Row: {
          id: string;
          code: string;
          type: string;
          value: number;
          max_uses: number;
          used_count: number;
          is_active: boolean;
          expires_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          type: string;
          value: number;
          max_uses?: number;
          used_count?: number;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          type?: string;
          value?: number;
          max_uses?: number;
          used_count?: number;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      pro_voucher_redemptions: {
        Row: {
          id: string;
          voucher_id: string;
          user_id: string;
          redeemed_at: string;
        };
        Insert: {
          id?: string;
          voucher_id: string;
          user_id: string;
          redeemed_at?: string;
        };
        Update: {
          id?: string;
          voucher_id?: string;
          user_id?: string;
          redeemed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pro_voucher_redemptions_voucher_id_fkey";
            columns: ["voucher_id"];
            isOneToOne: false;
            referencedRelation: "pro_vouchers";
            referencedColumns: ["id"];
          },
        ];
      };
      wallets: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          type: string;
          balance: number;
          icon: string;
          color: string;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          type?: string;
          balance?: number;
          icon?: string;
          color?: string;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          type?: string;
          balance?: number;
          icon?: string;
          color?: string;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          wallet_id: string | null;
          type: string;
          amount: number;
          category: string;
          note: string;
          occurred_at: string;
          group_expense_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          wallet_id?: string | null;
          type: string;
          amount: number;
          category?: string;
          note?: string;
          occurred_at?: string;
          group_expense_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          wallet_id?: string | null;
          type?: string;
          amount?: number;
          category?: string;
          note?: string;
          occurred_at?: string;
          group_expense_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_wallet_id_fkey";
            columns: ["wallet_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_group_expense_id_fkey";
            columns: ["group_expense_id"];
            isOneToOne: false;
            referencedRelation: "group_expenses";
            referencedColumns: ["id"];
          },
        ];
      };
      piggy_banks: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          target_amount: number;
          current_amount: number;
          icon: string;
          color: string;
          cover_url: string | null;
          deadline_date: string | null;
          is_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          target_amount: number;
          current_amount?: number;
          icon?: string;
          color?: string;
          cover_url?: string | null;
          deadline_date?: string | null;
          is_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          target_amount?: number;
          current_amount?: number;
          icon?: string;
          color?: string;
          cover_url?: string | null;
          deadline_date?: string | null;
          is_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      piggy_logs: {
        Row: {
          id: string;
          piggy_bank_id: string;
          user_id: string;
          wallet_id: string | null;
          amount: number;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          piggy_bank_id: string;
          user_id: string;
          wallet_id?: string | null;
          amount: number;
          note?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          piggy_bank_id?: string;
          user_id?: string;
          wallet_id?: string | null;
          amount?: number;
          note?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "piggy_logs_piggy_bank_id_fkey";
            columns: ["piggy_bank_id"];
            isOneToOne: false;
            referencedRelation: "piggy_banks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "piggy_logs_wallet_id_fkey";
            columns: ["wallet_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id"];
          },
        ];
      };
      mascot_inventory: {
        Row: {
          id: string;
          user_id: string;
          item_key: string;
          purchased_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          item_key: string;
          purchased_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          item_key?: string;
          purchased_at?: string;
        };
        Relationships: [];
      };
      category_budgets: {
        Row: {
          id: string;
          user_id: string;
          category: string;
          monthly_limit: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category: string;
          monthly_limit: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          category?: string;
          monthly_limit?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      quest_claims: {
        Row: {
          id: string;
          user_id: string;
          claim_date: string;
          quest_key: string;
          reward_coins: number;
          claimed_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          claim_date?: string;
          quest_key: string;
          reward_coins?: number;
          claimed_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          claim_date?: string;
          quest_key?: string;
          reward_coins?: number;
          claimed_at?: string;
        };
        Relationships: [];
      };
      referrals: {
        Row: {
          id: string;
          referrer_id: string;
          referred_id: string;
          reward_coins: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          referrer_id: string;
          referred_id: string;
          reward_coins?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          referrer_id?: string;
          referred_id?: string;
          reward_coins?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      quick_pins: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          amount: number;
          category: string;
          type: string;
          wallet_id: string | null;
          emoji: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          amount: number;
          category?: string;
          type?: string;
          wallet_id?: string | null;
          emoji?: string;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          amount?: number;
          category?: string;
          type?: string;
          wallet_id?: string | null;
          emoji?: string;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "quick_pins_wallet_id_fkey";
            columns: ["wallet_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id"];
          },
        ];
      };
      personal_debts: {
        Row: {
          id: string;
          user_id: string;
          direction: string;
          person_name: string;
          amount: number;
          paid_amount: number;
          creditor_bank_bin: string | null;
          creditor_bank_account_no: string | null;
          creditor_bank_account_name: string | null;
          note: string;
          due_date: string | null;
          wallet_id: string | null;
          is_settled: boolean;
          settled_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          direction: string;
          person_name: string;
          amount: number;
          paid_amount?: number;
          creditor_bank_bin?: string | null;
          creditor_bank_account_no?: string | null;
          creditor_bank_account_name?: string | null;
          note?: string;
          due_date?: string | null;
          wallet_id?: string | null;
          is_settled?: boolean;
          settled_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          direction?: string;
          person_name?: string;
          amount?: number;
          paid_amount?: number;
          creditor_bank_bin?: string | null;
          creditor_bank_account_no?: string | null;
          creditor_bank_account_name?: string | null;
          note?: string;
          due_date?: string | null;
          wallet_id?: string | null;
          is_settled?: boolean;
          settled_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "personal_debts_wallet_id_fkey";
            columns: ["wallet_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id"];
          },
        ];
      };
      installments: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          category: string;
          creditor_name: string | null;
          amount: number;
          total_periods: number;
          paid_periods: number;
          due_day: number;
          next_due_date: string | null;
          include_in_daily_limit: boolean;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          category?: string;
          creditor_name?: string | null;
          amount: number;
          total_periods: number;
          paid_periods?: number;
          due_day: number;
          next_due_date?: string | null;
          include_in_daily_limit?: boolean;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          category?: string;
          creditor_name?: string | null;
          amount?: number;
          total_periods?: number;
          paid_periods?: number;
          due_day?: number;
          next_due_date?: string | null;
          include_in_daily_limit?: boolean;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      installment_payments: {
        Row: {
          id: string;
          installment_id: string;
          user_id: string;
          period_start: number;
          period_end: number;
          periods_count: number;
          expected_amount: number;
          actual_amount: number;
          paid_at: string;
          note: string;
          transaction_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          installment_id: string;
          user_id: string;
          period_start: number;
          period_end: number;
          periods_count: number;
          expected_amount: number;
          actual_amount: number;
          paid_at?: string;
          note?: string;
          transaction_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          installment_id?: string;
          user_id?: string;
          period_start?: number;
          period_end?: number;
          periods_count?: number;
          expected_amount?: number;
          actual_amount?: number;
          paid_at?: string;
          note?: string;
          transaction_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "installment_payments_installment_id_fkey";
            columns: ["installment_id"];
            isOneToOne: false;
            referencedRelation: "installments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "installment_payments_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
        ];
      };
      debt_payments: {
        Row: {
          id: string;
          debt_id: string;
          user_id: string;
          amount: number;
          wallet_id: string | null;
          transaction_id: string | null;
          note: string;
          paid_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          debt_id: string;
          user_id: string;
          amount: number;
          wallet_id?: string | null;
          transaction_id?: string | null;
          note?: string;
          paid_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          debt_id?: string;
          user_id?: string;
          amount?: number;
          wallet_id?: string | null;
          transaction_id?: string | null;
          note?: string;
          paid_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "debt_payments_debt_id_fkey";
            columns: ["debt_id"];
            isOneToOne: false;
            referencedRelation: "personal_debts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "debt_payments_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "debt_payments_wallet_id_fkey";
            columns: ["wallet_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id"];
          },
        ];
      };
      financial_reminder_logs: {
        Row: {
          id: string;
          reminder_type: string;
          obligation_id: string;
          user_id: string;
          due_date: string;
          channel: string;
          days_before: number;
          status: string;
          sent_at: string;
        };
        Insert: {
          id?: string;
          reminder_type: string;
          obligation_id: string;
          user_id: string;
          due_date: string;
          channel: string;
          days_before: number;
          status?: string;
          sent_at?: string;
        };
        Update: {
          id?: string;
          reminder_type?: string;
          obligation_id?: string;
          user_id?: string;
          due_date?: string;
          channel?: string;
          days_before?: number;
          status?: string;
          sent_at?: string;
        };
        Relationships: [];
      };
      app_announcements: {
        Row: {
          id: string;
          title: string;
          message: string;
          cta_label: string | null;
          cta_href: string | null;
          tone: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          message?: string;
          cta_label?: string | null;
          cta_href?: string | null;
          tone?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          message?: string;
          cta_label?: string | null;
          cta_href?: string | null;
          tone?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reward_redemptions: {
        Row: {
          id: string;
          user_id: string;
          reward_code: string;
          points_spent: number;
          reward_label: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          reward_code: string;
          points_spent: number;
          reward_label: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          reward_code?: string;
          points_spent?: number;
          reward_label?: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      group_guests: {
        Row: {
          id: string;
          group_id: string;
          display_name: string;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          display_name: string;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          display_name?: string;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_guests_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_expenses: {
        Row: {
          id: string;
          group_id: string;
          paid_by: string | null;
          paid_by_guest_id: string | null;
          entry_type: string;
          title: string;
          category: string;
          total_amount: number;
          split_method: string;
          note: string | null;
          expense_date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          paid_by?: string | null;
          paid_by_guest_id?: string | null;
          entry_type?: string;
          title: string;
          category?: string;
          total_amount: number;
          split_method?: string;
          note?: string | null;
          expense_date?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          paid_by?: string | null;
          paid_by_guest_id?: string | null;
          entry_type?: string;
          title?: string;
          category?: string;
          total_amount?: number;
          split_method?: string;
          note?: string | null;
          expense_date?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_expenses_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_expense_splits: {
        Row: {
          id: string;
          expense_id: string;
          group_id: string;
          user_id: string | null;
          guest_id: string | null;
          share_amount: number;
          is_settled: boolean;
          settled_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          expense_id: string;
          group_id: string;
          user_id?: string | null;
          guest_id?: string | null;
          share_amount: number;
          is_settled?: boolean;
          settled_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          expense_id?: string;
          group_id?: string;
          user_id?: string | null;
          guest_id?: string | null;
          share_amount?: number;
          is_settled?: boolean;
          settled_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_expense_splits_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "group_expenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_expense_splits_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_settlements: {
        Row: {
          id: string;
          group_id: string;
          from_user_id: string | null;
          to_user_id: string | null;
          from_guest_id: string | null;
          to_guest_id: string | null;
          amount: number;
          status: string;
          note: string | null;
          confirmed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          from_user_id?: string | null;
          to_user_id?: string | null;
          from_guest_id?: string | null;
          to_guest_id?: string | null;
          amount: number;
          status?: string;
          note?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          from_user_id?: string | null;
          to_user_id?: string | null;
          from_guest_id?: string | null;
          to_guest_id?: string | null;
          amount?: number;
          status?: string;
          note?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_settlements_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      wheel_prizes: {
        Row: {
          id?: string;
          code: string;
          name?: string;
          label: string;
          short_label: string;
          emoji?: string;
          color?: string;
          color_hex: string;
          reward_type?: string;
          prize_type: string;
          reward_value?: number;
          value_amount: number;
          requires_payout: boolean;
          weight: number;
          monthly_limit: number | null;
          remaining_stock: number | null;
          stock_month: string | null;
          min_active_days: number;
          sort_order: number;
          is_active: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Insert: {
          id?: string;
          code: string;
          name?: string;
          label: string;
          short_label: string;
          emoji?: string;
          color?: string;
          color_hex?: string;
          reward_type?: string;
          prize_type: string;
          reward_value?: number;
          value_amount?: number;
          requires_payout?: boolean;
          weight?: number;
          monthly_limit?: number | null;
          remaining_stock?: number | null;
          stock_month?: string | null;
          min_active_days?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          label?: string;
          short_label?: string;
          emoji?: string;
          color?: string;
          color_hex?: string;
          reward_type?: string;
          prize_type?: string;
          reward_value?: number;
          value_amount?: number;
          requires_payout?: boolean;
          weight?: number;
          monthly_limit?: number | null;
          remaining_stock?: number | null;
          stock_month?: string | null;
          min_active_days?: number;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      wheel_spins: {
        Row: {
          id: string;
          user_id: string;
          prize_id?: string | null;
          prize_code: string;
          prize_label: string;
          prize_name?: string;
          reward_type?: string;
          reward_value?: number;
          points_spent: number;
          cost_points?: number;
          spin_date: string;
          requires_payout?: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          prize_id?: string | null;
          prize_code: string;
          prize_label: string;
          prize_name?: string;
          reward_type?: string;
          reward_value?: number;
          points_spent?: number;
          cost_points?: number;
          spin_date?: string;
          requires_payout?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          prize_id?: string | null;
          prize_code?: string;
          prize_label?: string;
          prize_name?: string;
          reward_type?: string;
          reward_value?: number;
          points_spent?: number;
          cost_points?: number;
          spin_date?: string;
          requires_payout?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      reward_payout_requests: {
        Row: {
          id: string;
          user_id: string;
          spin_id: string | null;
          redemption_id?: string | null;
          prize_code: string;
          prize_label: string;
          prize_name?: string;
          amount_vnd: number;
          amount?: number;
          payout_method: string;
          payout_type?: string;
          bank_code: string | null;
          bank_bin?: string | null;
          bank_name?: string | null;
          bank_account: string | null;
          bank_account_no?: string | null;
          bank_account_name: string | null;
          phone_number: string | null;
          carrier: string | null;
          telco?: string | null;
          status: string;
          admin_note: string | null;
          points_refunded?: boolean;
          processed_at: string | null;
          created_at: string;
          updated_at?: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          spin_id?: string | null;
          redemption_id?: string | null;
          prize_code: string;
          prize_label: string;
          prize_name?: string;
          amount_vnd: number;
          amount?: number;
          payout_method?: string;
          payout_type?: string;
          bank_code?: string | null;
          bank_bin?: string | null;
          bank_name?: string | null;
          bank_account?: string | null;
          bank_account_no?: string | null;
          bank_account_name?: string | null;
          phone_number?: string | null;
          carrier?: string | null;
          telco?: string | null;
          status?: string;
          admin_note?: string | null;
          points_refunded?: boolean;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          spin_id?: string | null;
          redemption_id?: string | null;
          prize_code?: string;
          prize_label?: string;
          prize_name?: string;
          amount_vnd?: number;
          amount?: number;
          payout_method?: string;
          payout_type?: string;
          bank_code?: string | null;
          bank_bin?: string | null;
          bank_name?: string | null;
          bank_account?: string | null;
          bank_account_no?: string | null;
          bank_account_name?: string | null;
          phone_number?: string | null;
          carrier?: string | null;
          telco?: string | null;
          status?: string;
          admin_note?: string | null;
          points_refunded?: boolean;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      referral_events: {
        Row: {
          id: string;
          referrer_id: string;
          referred_user_id: string;
          referred_id?: string | null;
          referral_code: string;
          referrer_signup_points: number;
          referred_signup_points: number;
          active_bonus_points: number;
          active_bonus_awarded: boolean;
          active_bonus_awarded_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          referrer_id: string;
          referred_user_id: string;
          referred_id?: string | null;
          referral_code: string;
          referrer_signup_points?: number;
          referred_signup_points?: number;
          active_bonus_points?: number;
          active_bonus_awarded?: boolean;
          active_bonus_awarded_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          referrer_id?: string;
          referred_user_id?: string;
          referred_id?: string | null;
          referral_code?: string;
          referrer_signup_points?: number;
          referred_signup_points?: number;
          active_bonus_points?: number;
          active_bonus_awarded?: boolean;
          active_bonus_awarded_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      in_app_notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          action_url: string | null;
          metadata: Json | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type?: string;
          title: string;
          body: string;
          action_url?: string | null;
          metadata?: Json | null;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: string;
          title?: string;
          body?: string;
          action_url?: string | null;
          metadata?: Json | null;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      reward_economy_settings: {
        Row: {
          id: number;
          monthly_budget_vnd: number;
          revenue_share_percent: number;
          seed_budget_vnd: number;
          weekly_cap_vnd: number;
          emergency_pause_cash_prizes: boolean;
          spin_cost_points: number;
          daily_spin_limit: number;
          wheel_spin_cost?: number;
          wheel_max_daily_spins?: number;
          daily_checkin_points: number;
          referral_signup_points?: number;
          referral_signup_referrer_points?: number;
          referral_signup_referred_points?: number;
          referral_active_bonus_points: number;
          weekly_share_points?: number;
          updated_at: string;
        };
        Insert: {
          id?: number;
          monthly_budget_vnd?: number;
          revenue_share_percent?: number;
          seed_budget_vnd?: number;
          weekly_cap_vnd?: number;
          emergency_pause_cash_prizes?: boolean;
          spin_cost_points?: number;
          daily_spin_limit?: number;
          wheel_spin_cost?: number;
          wheel_max_daily_spins?: number;
          daily_checkin_points?: number;
          referral_signup_points?: number;
          referral_signup_referrer_points?: number;
          referral_signup_referred_points?: number;
          referral_active_bonus_points?: number;
          weekly_share_points?: number;
          updated_at?: string;
        };
        Update: {
          id?: number;
          monthly_budget_vnd?: number;
          revenue_share_percent?: number;
          seed_budget_vnd?: number;
          weekly_cap_vnd?: number;
          emergency_pause_cash_prizes?: boolean;
          spin_cost_points?: number;
          daily_spin_limit?: number;
          wheel_spin_cost?: number;
          wheel_max_daily_spins?: number;
          daily_checkin_points?: number;
          referral_signup_points?: number;
          referral_signup_referrer_points?: number;
          referral_signup_referred_points?: number;
          referral_active_bonus_points?: number;
          weekly_share_points?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_point_adjustments: {
        Row: {
          id: string;
          target_user_id: string;
          user_id?: string | null;
          admin_email: string;
          delta_points: number;
          balance_before: number;
          balance_after: number;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          target_user_id: string;
          user_id?: string | null;
          admin_email: string;
          delta_points: number;
          balance_before: number;
          balance_after: number;
          reason: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          target_user_id?: string;
          user_id?: string | null;
          admin_email?: string;
          delta_points?: number;
          balance_before?: number;
          balance_after?: number;
          reason?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      record_installment_payment: {
        Args: {
          p_user_id: string;
          p_installment_id: string;
          p_mode: string;
          p_periods_count: number;
          p_actual_amount: number | null;
          p_wallet_id: string | null;
          p_note: string | null;
          p_paid_at: string | null;
          p_next_due_date: string | null;
        };
        Returns: string;
      };
      record_debt_payment: {
        Args: {
          p_user_id: string;
          p_debt_id: string;
          p_amount: number;
          p_wallet_id: string | null;
          p_note: string | null;
        };
        Returns: string;
      };
      spin_wheel_atomic: {
        Args: {
          p_user_id: string;
          p_prize_id: string | null;
          p_prize_code: string;
          p_prize_name: string;
          p_reward_type: string;
          p_reward_value: number;
          p_streak_freeze_cap: number;
        };
        Returns: Json;
      };
      spin_ting_wheel: {
        Args: {
          p_user_id: string;
          p_allow_cash: boolean;
        };
        Returns: Json;
      };
      redeem_ting_reward: {
        Args: {
          p_user_id: string;
          p_reward_code: string;
          p_allow_cash: boolean;
        };
        Returns: Json;
      };
    };
    Enums: {
      item_type: ItemType;
      billing_cycle: BillingCycle;
      item_status: ItemStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
