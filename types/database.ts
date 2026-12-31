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

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          monthly_budget_limit: number;
          default_currency: string;
          timezone: string;
          bank_bin: string | null;
          bank_account_no: string | null;
          bank_account_name: string | null;
          email_notifications: boolean;
          push_notifications: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          monthly_budget_limit?: number;
          default_currency?: string;
          timezone?: string;
          bank_bin?: string | null;
          bank_account_no?: string | null;
          bank_account_name?: string | null;
          email_notifications?: boolean;
          push_notifications?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          monthly_budget_limit?: number;
          default_currency?: string;
          timezone?: string;
          bank_bin?: string | null;
          bank_account_no?: string | null;
          bank_account_name?: string | null;
          email_notifications?: boolean;
          push_notifications?: boolean;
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
