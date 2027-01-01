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
          ting_coins: number;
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
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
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
          ting_coins?: number;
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
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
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
          ting_coins?: number;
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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      item_type: ItemType;
      billing_cycle: BillingCycle;
      item_status: ItemStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
