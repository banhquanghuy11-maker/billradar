import { getEmailAppUrl } from "@/lib/app-url";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isEmailConfigured,
  sendReminderEmail,
} from "@/lib/notifications/email";
import { isWebPushConfigured, sendWebPush } from "@/lib/notifications/push";
import {
  calculateDaysLeft,
  calculateMyShare,
  DEFAULT_REMINDER_HOUR,
  formatDisplayDate,
  formatVND,
  getCurrentHourInHoChiMinh,
  getTodayInHoChiMinh,
  shouldTriggerReminder,
} from "@/src/lib/billing-date";
import {
  makeContributionKey,
  resolveReminderRecipients,
} from "@/src/lib/groups";

export interface RemindersRunOptions {
  /** Bỏ qua kiểm tra khung giờ nhắc (dùng khi Admin bấm test thủ công trên /admin) */
  force?: boolean;
}

export interface RemindersRunResult {
  ok: true;
  today: string;
  current_hour_vn: number;
  forced: boolean;
  emailBaseUrl: string;
  scanned: number;
  matched: number;
  skipped_hour: number;
  skipped_paid: number;
  push_sent: number;
  email_sent: number;
  skipped_duplicate: number;
  failed: number;
}

interface ReminderProfileRow {
  id: string;
  full_name: string | null;
  email_notifications: boolean;
  push_notifications: boolean;
  reminder_hour?: number | null;
}

interface FinancialReminderStats {
  scanned: number;
  matched: number;
  skipped_hour: number;
  push_sent: number;
  email_sent: number;
  skipped_duplicate: number;
  failed: number;
}

async function runFinancialObligationReminders(params: {
  admin: ReturnType<typeof createAdminClient>;
  today: string;
  currentHourVn: number;
  emailBaseUrl: string;
  force: boolean;
}): Promise<FinancialReminderStats> {
  const { admin, today, currentHourVn, emailBaseUrl, force } = params;
  const [installmentsRes, debtsRes] = await Promise.all([
    admin
      .from("installments")
      .select("id, user_id, name, amount, paid_periods, total_periods, next_due_date, status")
      .eq("status", "active"),
    admin
      .from("personal_debts")
      .select("id, user_id, direction, person_name, amount, paid_amount, due_date, is_settled")
      .eq("is_settled", false)
      .not("due_date", "is", null),
  ]);
  if (installmentsRes.error) {
    throw new Error(`Không thể truy vấn khoản trả góp nhắc hạn: ${installmentsRes.error.message}`);
  }
  if (debtsRes.error) {
    throw new Error(`Không thể truy vấn sổ nợ nhắc hạn: ${debtsRes.error.message}`);
  }

  const tasks = [
    ...(installmentsRes.data ?? []).flatMap((item) => {
      if (!item.next_due_date) return [];
      const daysLeft = calculateDaysLeft(item.next_due_date, today);
      if (daysLeft !== 0 && daysLeft !== 3) return [];
      const nextPeriod = Number(item.paid_periods) + 1;
      return [{
        type: "installment" as const,
        id: item.id,
        userId: item.user_id,
        name: item.name,
        amount: Number(item.amount),
        dueDate: item.next_due_date,
        daysLeft,
        periodLabel: `Kỳ #${nextPeriod}/${item.total_periods}`,
        targetUrl: `${emailBaseUrl}/wallets?tab=installments&pay=${encodeURIComponent(item.id)}`,
      }];
    }),
    ...(debtsRes.data ?? []).flatMap((debt) => {
      if (!debt.due_date) return [];
      const daysLeft = calculateDaysLeft(debt.due_date, today);
      if (daysLeft !== 0 && daysLeft !== 3) return [];
      const directionLabel = debt.direction === "lent" ? "Thu nợ từ" : "Trả nợ cho";
      return [{
        type: "debt" as const,
        id: debt.id,
        userId: debt.user_id,
        name: `${directionLabel} ${debt.person_name}`,
        amount: Math.max(0, Number(debt.amount) - Number(debt.paid_amount ?? 0)),
        dueDate: debt.due_date,
        daysLeft,
        periodLabel: "Ngày hẹn",
        targetUrl: `${emailBaseUrl}/wallets?tab=debts&pay=${encodeURIComponent(debt.id)}`,
      }];
    }),
  ];

  const userIds = Array.from(new Set(tasks.map((task) => task.userId)));
  if (userIds.length === 0) {
    return {
      scanned: (installmentsRes.data?.length ?? 0) + (debtsRes.data?.length ?? 0),
      matched: 0,
      skipped_hour: 0,
      push_sent: 0,
      email_sent: 0,
      skipped_duplicate: 0,
      failed: 0,
    };
  }

  const [profilesRes, subscriptionsRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email_notifications, push_notifications, reminder_hour")
      .in("id", userIds),
    admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .in("user_id", userIds),
  ]);
  if (profilesRes.error) {
    throw new Error(`Không thể tải tùy chọn nhắc hạn: ${profilesRes.error.message}`);
  }
  if (subscriptionsRes.error) {
    throw new Error(`Không thể tải thiết bị nhận nhắc hạn: ${subscriptionsRes.error.message}`);
  }

  const profiles = new Map(
    (profilesRes.data ?? []).map((profile) => [profile.id, profile])
  );
  const subscriptions = new Map<
    string,
    Array<{ id: string; endpoint: string; p256dh: string; auth: string }>
  >();
  for (const subscription of subscriptionsRes.data ?? []) {
    const list = subscriptions.get(subscription.user_id) ?? [];
    list.push(subscription);
    subscriptions.set(subscription.user_id, list);
  }

  const pushReady = isWebPushConfigured();
  const emailReady = isEmailConfigured();
  let skippedHour = 0;
  let pushSent = 0;
  let emailSent = 0;
  let skippedDuplicate = 0;
  let failed = 0;

  async function claimDelivery(
    task: (typeof tasks)[number],
    userId: string,
    channel: "push" | "email"
  ): Promise<string | null> {
    const { data, error } = await admin
      .from("financial_reminder_logs")
      .insert({
        reminder_type: task.type,
        obligation_id: task.id,
        user_id: userId,
        due_date: task.dueDate,
        channel,
        days_before: task.daysLeft,
        status: "pending",
      })
      .select("id")
      .single();
    if (error?.code === "23505") return null;
    if (error || !data) {
      throw new Error(`Không thể ghi log nhắc hạn: ${error?.message ?? "Không có kết quả."}`);
    }
    return data.id;
  }

  async function updateDelivery(id: string, status: string) {
    const { error } = await admin
      .from("financial_reminder_logs")
      .update({ status })
      .eq("id", id);
    if (error) {
      throw new Error(`Không thể cập nhật log nhắc hạn: ${error.message}`);
    }
  }

  for (const task of tasks) {
    const profile = profiles.get(task.userId);
    const reminderHour = profile?.reminder_hour ?? DEFAULT_REMINDER_HOUR;
    if (!force && currentHourVn !== reminderHour) {
      skippedHour += 1;
      continue;
    }

    const dayPhrase =
      task.daysLeft === 0 ? "hôm nay" : "sau 3 ngày";
    const title =
      task.type === "installment" ? "Sắp tới kỳ trả góp" : "Sắp tới ngày hẹn Vay & Nợ";
    const body = task.type === "installment"
      ? `${task.periodLabel} ${task.name} (${formatVND(task.amount)}) đến hạn ${dayPhrase}, ${formatDisplayDate(task.dueDate)}.`
      : `${task.name} (${formatVND(task.amount)} còn lại) đến hạn ${dayPhrase}, ${formatDisplayDate(task.dueDate)}.`;

    if (
      pushReady &&
      (profile?.push_notifications ?? true)
    ) {
      const userSubs = subscriptions.get(task.userId) ?? [];
      if (userSubs.length > 0) {
        const logId = await claimDelivery(task, task.userId, "push");
        if (!logId) {
          skippedDuplicate += 1;
        } else {
          let delivered = false;
          let lastError = "";
          for (const subscription of userSubs) {
            const result = await sendWebPush(subscription, {
              title,
              body,
              url: task.targetUrl,
              tag: `tingvi-${task.type}-${task.id}-${task.dueDate}-${task.daysLeft}`,
            });
            if (result.ok) {
              delivered = true;
            } else {
              lastError = result.message;
              if (result.gone) {
                await admin.from("push_subscriptions").delete().eq("id", subscription.id);
              }
            }
          }
          await updateDelivery(
            logId,
            delivered ? "sent" : `failed: ${lastError.slice(0, 180)}`
          );
          if (delivered) pushSent += 1;
          else failed += 1;
        }
      }
    }

    if (emailReady && (profile?.email_notifications ?? true)) {
      const { data: userData, error: userError } =
        await admin.auth.admin.getUserById(task.userId);
      if (userError) {
        console.error("[reminders] Không thể tải email người dùng:", userError);
        failed += 1;
        continue;
      }
      if (userData.user?.email) {
        const logId = await claimDelivery(task, task.userId, "email");
        if (!logId) {
          skippedDuplicate += 1;
        } else {
          const result = await sendReminderEmail({
            to: userData.user.email,
            fullName: profile?.full_name,
            itemName: task.name,
            itemType: "fixed_bill",
            amount: task.amount,
            myShare: task.amount,
            splitCount: 1,
            dueDate: task.dueDate,
            daysLeft: task.daysLeft,
            reminderKind: task.type,
            periodLabel: task.periodLabel,
            appUrl: emailBaseUrl,
          });
          await updateDelivery(
            logId,
            result.ok ? "sent" : `failed: ${result.message.slice(0, 180)}`
          );
          if (result.ok) emailSent += 1;
          else failed += 1;
        }
      }
    }
  }

  return {
    scanned: (installmentsRes.data?.length ?? 0) + (debtsRes.data?.length ?? 0),
    matched: tasks.length,
    skipped_hour: skippedHour,
    push_sent: pushSent,
    email_sent: emailSent,
    skipped_duplicate: skippedDuplicate,
    failed,
  };
}

/**
 * Logic quét và gửi thông báo nhắc hạn dùng chung cho Cron API và nút chạy thử Admin.
 * - Khoản cá nhân (group_id IS NULL): nhắc đúng item.user_id.
 * - Khoản Nhóm chung (group_id IS NOT NULL): quét toàn bộ thành viên trong group_members:
 *   + Kiểm tra profiles.reminder_hour riêng của từng thành viên (trừ khi force=true).
 *   + Bỏ qua thành viên đã tự tích "Tôi đã đóng" kỳ này trong group_item_contributions.
 *   + Chống gửi lặp độc lập theo từng (user_id + item_id + due_date_snapshot + channel + days_before).
 *   + Gửi Web Push & Gmail SMTP có kèm tên nhóm (vd: [Tên Nhóm] Tiền phòng sắp đến hạn...).
 */
export async function runRemindersJob(
  options: RemindersRunOptions = {}
): Promise<RemindersRunResult> {
  const force = Boolean(options.force);
  const admin = createAdminClient();
  const now = new Date();
  const today = getTodayInHoChiMinh(now);
  const currentHourVn = getCurrentHourInHoChiMinh(now);
  const emailBaseUrl = getEmailAppUrl();

  console.info(
    `[reminders] Running job: today=${today}, hour_vn=${currentHourVn}, force=${force}, emailBaseUrl=${emailBaseUrl}`
  );

  const { data: activeItems, error: itemsError } = await admin
    .from("recurring_items")
    .select("*")
    .eq("status", "active");

  if (itemsError) {
    throw new Error(`Không thể truy vấn recurring_items: ${itemsError.message}`);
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
  const financialReminders = await runFinancialObligationReminders({
    admin,
    today,
    currentHourVn,
    emailBaseUrl,
    force,
  });

  if (matched.length === 0) {
    return {
      ok: true,
      today,
      current_hour_vn: currentHourVn,
      forced: force,
      emailBaseUrl,
      scanned: items.length + financialReminders.scanned,
      matched: financialReminders.matched,
      skipped_hour: financialReminders.skipped_hour,
      skipped_paid: 0,
      push_sent: financialReminders.push_sent,
      email_sent: financialReminders.email_sent,
      skipped_duplicate: financialReminders.skipped_duplicate,
      failed: financialReminders.failed,
    };
  }

  // 1. Tải thông tin Nhóm chung, thành viên và trạng thái "Tôi đã đóng" cho các khoản nhóm
  const groupIds = Array.from(
    new Set(
      matched
        .map((m) => m.item.group_id)
        .filter((gid): gid is string => typeof gid === "string" && gid.length > 0)
    )
  );
  const groupItemIds = matched
    .filter((m) => Boolean(m.item.group_id))
    .map((m) => m.item.id);

  const groupNameMap = new Map<string, string>();
  const groupMembersByGroupId = new Map<string, string[]>();
  const contributedKeys = new Set<string>();

  if (groupIds.length > 0) {
    const [groupsRes, membersRes, contribRes] = await Promise.all([
      admin.from("groups").select("id, name").in("id", groupIds),
      admin
        .from("group_members")
        .select("group_id, user_id")
        .in("group_id", groupIds),
      groupItemIds.length > 0
        ? admin
            .from("group_item_contributions")
            .select("item_id, due_date, user_id")
            .in("item_id", groupItemIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    for (const g of groupsRes.data ?? []) {
      groupNameMap.set(g.id, g.name);
    }

    for (const m of membersRes.data ?? []) {
      const list = groupMembersByGroupId.get(m.group_id) ?? [];
      list.push(m.user_id);
      groupMembersByGroupId.set(m.group_id, list);
    }

    for (const c of contribRes.data ?? []) {
      contributedKeys.add(makeContributionKey(c.item_id, c.due_date, c.user_id));
    }
  }

  // 2. Gom toàn bộ userId ứng viên (cả chủ khoản cá nhân lẫn mọi thành viên trong các nhóm)
  const candidateUserIds = new Set<string>();
  for (const { item } of matched) {
    if (item.group_id) {
      const members = groupMembersByGroupId.get(item.group_id) ?? [];
      if (members.length > 0) {
        for (const uid of members) candidateUserIds.add(uid);
      } else {
        candidateUserIds.add(item.user_id);
      }
    } else {
      candidateUserIds.add(item.user_id);
    }
  }

  const allUserIds = Array.from(candidateUserIds);

  // Thử lấy cả cột reminder_hour; nếu DB chưa chạy migration 002 thì fallback an toàn về mặc định 08:00
  let profileRows: ReminderProfileRow[] = [];
  const profilesWithHourRes = await admin
    .from("profiles")
    .select(
      "id, full_name, email_notifications, push_notifications, reminder_hour"
    )
    .in("id", allUserIds);

  if (profilesWithHourRes.error) {
    const fallbackProfilesRes = await admin
      .from("profiles")
      .select("id, full_name, email_notifications, push_notifications")
      .in("id", allUserIds);
    profileRows = (fallbackProfilesRes.data ?? []).map((p) => ({
      ...p,
      reminder_hour: DEFAULT_REMINDER_HOUR,
    }));
  } else {
    profileRows = profilesWithHourRes.data ?? [];
  }

  const subsRes = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", allUserIds);

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));
  const reminderHourByUserId = new Map<string, number | null | undefined>(
    profileRows.map((p) => [p.id, p.reminder_hour])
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
   * Kiểm tra chống gửi lặp độc lập theo TỪNG thành viên (user_id + item_id + due_date_snapshot + channel + days_before).
   * Trả về:
   * - { claimed: true, logId } nếu được phép gửi (logId có thể là null nếu DB vẫn giữ unique index cũ chưa có user_id)
   * - { claimed: false } nếu thành viên này đã được gửi rồi
   */
  async function claimNotificationSlot(params: {
    itemId: string;
    userId: string;
    dueDateSnapshot: string;
    channel: "push" | "email";
    daysBefore: number;
  }): Promise<{ claimed: true; logId: string | null } | { claimed: false }> {
    const { data: existing } = await admin
      .from("notification_logs")
      .select("id")
      .eq("user_id", params.userId)
      .eq("item_id", params.itemId)
      .eq("due_date_snapshot", params.dueDateSnapshot)
      .eq("channel", params.channel)
      .eq("days_before", params.daysBefore)
      .maybeSingle();

    if (existing) {
      return { claimed: false };
    }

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
        // Kiểm tra lại xem chính user này đã có bản ghi chưa (race condition) hay do constraint cũ thiếu cột user_id
        const { data: doubleCheck } = await admin
          .from("notification_logs")
          .select("id")
          .eq("user_id", params.userId)
          .eq("item_id", params.itemId)
          .eq("due_date_snapshot", params.dueDateSnapshot)
          .eq("channel", params.channel)
          .eq("days_before", params.daysBefore)
          .maybeSingle();

        if (doubleCheck) {
          return { claimed: false };
        }
        // Constraint cũ chưa cập nhật user_id -> vẫn cho gửi tới thành viên nhóm thay vì chặn nhầm
        return { claimed: true, logId: null };
      }
      throw new Error(`Không thể ghi notification_logs: ${error.message}`);
    }

    return { claimed: true, logId: data?.id ?? null };
  }

  const pushReady = isWebPushConfigured();
  const emailReady = isEmailConfigured();

  let skippedHour = 0;
  let skippedPaid = 0;
  let pushSent = 0;
  let emailSent = 0;
  let skippedDuplicate = 0;
  let failed = 0;

  for (const { item, daysLeft } of matched) {
    const groupName = item.group_id
      ? (groupNameMap.get(item.group_id) ?? "Nhóm chung")
      : null;

    const recipientCheck = resolveReminderRecipients({
      itemId: item.id,
      itemOwnerUserId: item.user_id,
      groupId: item.group_id ?? null,
      dueDate: item.next_due_date,
      groupMemberIds: item.group_id
        ? (groupMembersByGroupId.get(item.group_id) ?? [])
        : [],
      reminderHourByUserId,
      contributedKeys,
      currentHourVn,
      force,
    });

    skippedPaid += recipientCheck.skippedPaidCount;
    skippedHour += recipientCheck.skippedHourCount;

    if (recipientCheck.recipientUserIds.length === 0) {
      continue;
    }

    const amount = Number(item.amount);
    const myShare = calculateMyShare(amount, item.split_count);
    const dueDisplay = formatDisplayDate(item.next_due_date);
    const isTrial = item.item_type === "trial";
    const isVariable = !isTrial && Boolean(item.is_variable_amount);

    const dayPhrase =
      daysLeft === 0
        ? "hôm nay"
        : daysLeft === 1
          ? "ngày mai"
          : `sau ${daysLeft} ngày`;

    const pushTitle = groupName
      ? isTrial
        ? `[${groupName}] Gói dùng thử sắp hết hạn: ${item.name}`
        : isVariable
          ? `[${groupName}] Sắp tới hạn ${item.name} (~${formatVND(myShare)} tạm tính)`
          : `[${groupName}] ${item.name} sắp đến hạn (phần bạn: ${formatVND(myShare)})`
      : isTrial
        ? `Gói dùng thử sắp hết hạn: ${item.name}`
        : isVariable
          ? `Sắp tới hạn: ${item.name}`
          : `Nhắc đóng tiền: ${item.name}`;

    const pushBody = isTrial
      ? `Hết hạn dùng thử ${dayPhrase} (${dueDisplay}). Mở TingVí để kiểm tra hoặc hủy ngay!`
      : isVariable
        ? `Sắp tới hạn ${item.name} (~${formatVND(myShare)} tạm tính) — chạm để chốt số thực kỳ này${item.payment_source ? ` • ${item.payment_source}` : ""}.`
        : `Phần của bạn: ${formatVND(myShare)} — hạn ${dayPhrase} (${dueDisplay})${item.payment_source ? ` • ${item.payment_source}` : ""}.`;

    const pushTargetUrl = item.group_id
      ? `${emailBaseUrl}/groups?open=${encodeURIComponent(item.group_id)}`
      : `${emailBaseUrl}/`;

    for (const targetUserId of recipientCheck.recipientUserIds) {
      const profile = profileMap.get(targetUserId);

      // 1. Kênh Web Push cho từng thành viên
      const userSubs = subsByUser.get(targetUserId) ?? [];
      if (
        pushReady &&
        (profile?.push_notifications ?? true) &&
        userSubs.length > 0
      ) {
        const slot = await claimNotificationSlot({
          itemId: item.id,
          userId: targetUserId,
          dueDateSnapshot: item.next_due_date,
          channel: "push",
          daysBefore: daysLeft,
        });

        if (!slot.claimed) {
          skippedDuplicate += 1;
        } else {
          let deliveredAny = false;
          let lastErrorMsg = "";
          for (const sub of userSubs) {
            const result = await sendWebPush(sub, {
              title: pushTitle,
              body: pushBody,
              url: pushTargetUrl,
              tag: `tingvi-${item.id}-${targetUserId}-${item.next_due_date}-${daysLeft}`,
            });

            if (result.ok) {
              deliveredAny = true;
            } else {
              lastErrorMsg = result.message;
              if (result.gone) {
                await admin
                  .from("push_subscriptions")
                  .delete()
                  .eq("id", sub.id);
              }
            }
          }

          if (slot.logId) {
            const nextStatus = deliveredAny
              ? "sent"
              : lastErrorMsg
                ? `failed: ${lastErrorMsg.slice(0, 180)}`
                : "failed";

            await admin
              .from("notification_logs")
              .update({ status: nextStatus })
              .eq("id", slot.logId);
          }

          if (deliveredAny) {
            pushSent += 1;
          } else {
            failed += 1;
          }
        }
      }

      // 2. Kênh Email (Gmail SMTP) cho từng thành viên
      if (emailReady && (profile?.email_notifications ?? true)) {
        try {
          const userEmail = await getUserEmail(targetUserId);
          if (userEmail) {
            const slot = await claimNotificationSlot({
              itemId: item.id,
              userId: targetUserId,
              dueDateSnapshot: item.next_due_date,
              channel: "email",
              daysBefore: daysLeft,
            });

            if (!slot.claimed) {
              skippedDuplicate += 1;
            } else {
              const emailRes = await sendReminderEmail({
                to: userEmail,
                fullName: profile?.full_name,
                groupName,
                itemName: item.name,
                itemType: item.item_type,
                amount,
                myShare,
                splitCount: item.split_count,
                isVariableAmount: isVariable,
                dueDate: item.next_due_date,
                daysLeft,
                paymentSource: item.payment_source,
                cancelUrl: item.cancel_url,
                appUrl: emailBaseUrl,
              });

              if (slot.logId) {
                const nextStatus = emailRes.ok
                  ? "sent"
                  : `failed: ${emailRes.message.slice(0, 180)}`;

                await admin
                  .from("notification_logs")
                  .update({ status: nextStatus })
                  .eq("id", slot.logId);
              }

              if (emailRes.ok) {
                emailSent += 1;
              } else {
                failed += 1;
              }
            }
          }
        } catch (emailErr) {
          console.error(
            `[reminders] Lỗi gửi email cho item ${item.id} (user ${targetUserId}):`,
            emailErr
          );
          failed += 1;
        }
      }
    }
  }

  return {
    ok: true,
    today,
    current_hour_vn: currentHourVn,
    forced: force,
    emailBaseUrl,
    scanned: items.length + financialReminders.scanned,
    matched: matched.length + financialReminders.matched,
    skipped_hour: skippedHour + financialReminders.skipped_hour,
    skipped_paid: skippedPaid,
    push_sent: pushSent + financialReminders.push_sent,
    email_sent: emailSent + financialReminders.email_sent,
    skipped_duplicate: skippedDuplicate + financialReminders.skipped_duplicate,
    failed: failed + financialReminders.failed,
  };
}
