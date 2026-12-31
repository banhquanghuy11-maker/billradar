import crypto from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isEmailConfigured,
  sendReminderEmail,
} from "@/lib/notifications/email";
import { isWebPushConfigured, sendWebPush } from "@/lib/notifications/push";
import {
  calculateDaysLeft,
  calculateMyShare,
  formatDisplayDate,
  formatVND,
  getTodayInHoChiMinh,
  shouldTriggerReminder,
} from "@/src/lib/billing-date";

export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: Request): {
  ok: boolean;
  reason?: string;
} {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return { ok: false, reason: "CRON_SECRET_MISSING" };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, reason: "UNAUTHORIZED" };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const expectedBuf = Buffer.from(secret, "utf8");
  const actualBuf = Buffer.from(token, "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return { ok: false, reason: "UNAUTHORIZED" };
  }

  const valid = crypto.timingSafeEqual(expectedBuf, actualBuf);
  return valid ? { ok: true } : { ok: false, reason: "UNAUTHORIZED" };
}

export async function POST(request: Request) {
  const authCheck = isAuthorizedCronRequest(request);
  if (!authCheck.ok) {
    if (authCheck.reason === "CRON_SECRET_MISSING") {
      return NextResponse.json(
        { error: "Máy chủ chưa cấu hình biến môi trường CRON_SECRET." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Không có quyền truy cập Cron endpoint." },
      { status: 401 }
    );
  }

  try {
    const admin = createAdminClient();
    const today = getTodayInHoChiMinh();
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

    const { data: activeItems, error: itemsError } = await admin
      .from("recurring_items")
      .select("*")
      .eq("status", "active");

    if (itemsError) {
      return NextResponse.json(
        { error: "Không thể truy vấn recurring_items.", details: itemsError.message },
        { status: 500 }
      );
    }

    const items = activeItems ?? [];
    const matched = items
      .map((item) => ({
        item,
        daysLeft: calculateDaysLeft(item.next_due_date, today),
      }))
      .filter(({ item, daysLeft }) =>
        shouldTriggerReminder(daysLeft, item.remind_before_days)
      );

    if (matched.length === 0) {
      return NextResponse.json({
        ok: true,
        today,
        scanned: items.length,
        matched: 0,
        push_sent: 0,
        email_sent: 0,
        skipped_duplicate: 0,
        failed: 0,
      });
    }

    const userIds = Array.from(new Set(matched.map((m) => m.item.user_id)));

    const [profilesRes, subsRes] = await Promise.all([
      admin
        .from("profiles")
        .select(
          "id, full_name, email_notifications, push_notifications"
        )
        .in("id", userIds),
      admin
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth")
        .in("user_id", userIds),
    ]);

    const profileMap = new Map(
      (profilesRes.data ?? []).map((p) => [p.id, p])
    );

    const subsByUser = new Map<
      string,
      Array<{ id: string; endpoint: string; p256dh: string; auth: string }>
    >();
    for (const sub of subsRes.data ?? []) {
      const list = subsByUser.get(sub.user_id) ?? [];
      list.push(sub);
      subsByUser.set(sub.user_id, list);
    }

    const userEmailCache = new Map<string, string | null>();
    async function getUserEmail(userId: string): Promise<string | null> {
      if (userEmailCache.has(userId)) {
        return userEmailCache.get(userId) ?? null;
      }
      const { data } = await admin.auth.admin.getUserById(userId);
      const email = data.user?.email ?? null;
      userEmailCache.set(userId, email);
      return email;
    }

    /**
     * Claim idempotent slot trong notification_logs bằng ràng buộc UNIQUE(item_id, due_date_snapshot, channel, days_before).
     * Trả về logId nếu chiếm slot thành công, hoặc null nếu đã tồn tại (tránh gửi trùng tuyệt đối).
     */
    async function claimNotificationSlot(params: {
      itemId: string;
      userId: string;
      dueDateSnapshot: string;
      channel: "push" | "email";
      daysBefore: number;
    }): Promise<string | null> {
      const { data, error } = await admin
        .from("notification_logs")
        .insert({
          item_id: params.itemId,
          user_id: params.userId,
          due_date_snapshot: params.dueDateSnapshot,
          channel: params.channel,
          days_before: params.daysBefore,
          status: "pending",
        })
        .select("id")
        .single();

      if (error) {
        if (error.code === "23505") {
          return null;
        }
        throw new Error(`Không thể ghi notification_logs: ${error.message}`);
      }

      return data?.id ?? null;
    }

    const pushReady = isWebPushConfigured();
    const emailReady = isEmailConfigured();

    let pushSent = 0;
    let emailSent = 0;
    let skippedDuplicate = 0;
    let failed = 0;

    for (const { item, daysLeft } of matched) {
      const profile = profileMap.get(item.user_id);
      const amount = Number(item.amount);
      const myShare = calculateMyShare(amount, item.split_count);
      const dueDisplay = formatDisplayDate(item.next_due_date);
      const isTrial = item.item_type === "trial";

      const dayPhrase =
        daysLeft === 0
          ? "hôm nay"
          : daysLeft === 1
            ? "ngày mai"
            : `sau ${daysLeft} ngày`;

      // 1. Kênh Web Push
      const userSubs = subsByUser.get(item.user_id) ?? [];
      if (
        pushReady &&
        (profile?.push_notifications ?? true) &&
        userSubs.length > 0
      ) {
        const logId = await claimNotificationSlot({
          itemId: item.id,
          userId: item.user_id,
          dueDateSnapshot: item.next_due_date,
          channel: "push",
          daysBefore: daysLeft,
        });

        if (!logId) {
          skippedDuplicate += 1;
        } else {
          let deliveredAny = false;
          for (const sub of userSubs) {
            const result = await sendWebPush(sub, {
              title: isTrial
                ? `Cảnh báo Free Trial: ${item.name}`
                : `Nhắc đóng tiền: ${item.name}`,
              body: isTrial
                ? `Hết hạn dùng thử ${dayPhrase} (${dueDisplay}). Mở app để kiểm tra hoặc hủy ngay!`
                : `Phần của bạn: ${formatVND(myShare)} — hạn ${dayPhrase} (${dueDisplay})${item.payment_source ? ` • ${item.payment_source}` : ""}.`,
              url: "/",
              tag: `billradar-${item.id}-${item.next_due_date}-${daysLeft}`,
            });

            if (result.ok) {
              deliveredAny = true;
            } else if (result.gone) {
              await admin
                .from("push_subscriptions")
                .delete()
                .eq("id", sub.id);
            }
          }

          await admin
            .from("notification_logs")
            .update({ status: deliveredAny ? "sent" : "failed" })
            .eq("id", logId);

          if (deliveredAny) {
            pushSent += 1;
          } else {
            failed += 1;
          }
        }
      }

      // 2. Kênh Email (Resend)
      if (emailReady && (profile?.email_notifications ?? true)) {
        const userEmail = await getUserEmail(item.user_id);
        if (userEmail) {
          const logId = await claimNotificationSlot({
            itemId: item.id,
            userId: item.user_id,
            dueDateSnapshot: item.next_due_date,
            channel: "email",
            daysBefore: daysLeft,
          });

          if (!logId) {
            skippedDuplicate += 1;
          } else {
            const emailRes = await sendReminderEmail({
              to: userEmail,
              fullName: profile?.full_name,
              itemName: item.name,
              itemType: item.item_type,
              amount,
              myShare,
              splitCount: item.split_count,
              dueDate: item.next_due_date,
              daysLeft,
              paymentSource: item.payment_source,
              cancelUrl: item.cancel_url,
              appUrl,
            });

            await admin
              .from("notification_logs")
              .update({ status: emailRes.ok ? "sent" : "failed" })
              .eq("id", logId);

            if (emailRes.ok) {
              emailSent += 1;
            } else {
              failed += 1;
            }
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      today,
      scanned: items.length,
      matched: matched.length,
      push_sent: pushSent,
      email_sent: emailSent,
      skipped_duplicate: skippedDuplicate,
      failed,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi chạy cron nhắc hạn.",
      },
      { status: 500 }
    );
  }
}
