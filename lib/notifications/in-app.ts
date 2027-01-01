import { createAdminClient } from "@/lib/supabase/admin";
import { sendGroupPushTargets } from "@/lib/groups/notify";
import type { Json } from "@/types/database";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export type InAppNotificationType =
  | "payout_completed"
  | "payout_rejected"
  | "pro_approved"
  | "pro_rejected"
  | "group_settlement"
  | "referral_signup"
  | "referral_active_bonus"
  | "mascot_evolved"
  | "general";

export interface CreateInAppNotificationInput {
  userId: string;
  type: InAppNotificationType;
  title: string;
  body: string;
  actionUrl?: string | null;
  metadata?: Json | null;
  /** Bắn thêm Web Push ngay (mặc định true cho thưởng/mời bạn) */
  sendPush?: boolean;
  pushTag?: string;
}

/**
 * Tạo 1 thông báo trong bảng `in_app_notifications` và tùy chọn đẩy kèm Web Push.
 * Tự nuốt lỗi phụ để không bao giờ làm hỏng thao tác chính.
 */
export async function createInAppNotification(
  admin: AdminSupabaseClient,
  input: CreateInAppNotificationInput
): Promise<void> {
  try {
    await admin.from("in_app_notifications").insert({
      user_id: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      action_url: input.actionUrl ?? null,
      metadata: input.metadata ?? null,
      is_read: false,
    });
  } catch (err) {
    console.warn("[createInAppNotification] insert warning:", err);
  }

  if (input.sendPush) {
    try {
      await sendGroupPushTargets([
        {
          userId: input.userId,
          title: input.title,
          body: input.body,
          url: input.actionUrl ?? "/",
          tag: input.pushTag ?? `tingvi-notif-${input.type}`,
        },
      ]);
    } catch (pushErr) {
      console.warn("[createInAppNotification] push warning:", pushErr);
    }
  }
}
