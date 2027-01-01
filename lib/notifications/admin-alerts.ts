import { after } from "next/server";
import { getEmailAppUrl } from "@/lib/app-url";
import { parseAdminEmails } from "@/lib/auth/admin";
import { createInAppNotification } from "@/lib/notifications/in-app";
import {
  sendAdminEssentialEmail,
  sendProOrderAdminNotificationEmail,
  type ProOrderAdminEmailParams,
} from "@/lib/notifications/email";
import { sendGroupPushTargets } from "@/lib/groups/notify";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminEssentialEvent =
  | "pro_order_paid"
  | "payout_requested"
  | "budget_threshold";

export type BudgetThresholdCrossing = "warning" | "limit" | null;

export function detectBudgetThresholdCrossing(
  beforeCommittedVnd: number,
  afterCommittedVnd: number,
  monthlyBudgetVnd: number
): BudgetThresholdCrossing {
  const budget = Math.max(0, Number(monthlyBudgetVnd) || 0);
  if (budget === 0) return null;

  const beforeRatio = Math.max(0, Number(beforeCommittedVnd) || 0) / budget;
  const afterRatio = Math.max(0, Number(afterCommittedVnd) || 0) / budget;
  if (beforeRatio < 1 && afterRatio >= 1) return "limit";
  if (beforeRatio < 0.8 && afterRatio >= 0.8) return "warning";
  return null;
}

export interface NotifyAdminEssentialPayload {
  event: AdminEssentialEvent;
  title: string;
  body: string;
  adminPath: string;
  proOrderEmail?: Omit<
    ProOrderAdminEmailParams,
    "to" | "adminPath" | "alertTitle" | "alertBody"
  >;
}

interface AdminRecipient {
  id: string;
  email: string;
}

function getSafeAdminPath(path: string): string {
  return path.startsWith("/") && !path.startsWith("//") ? path : "/admin";
}

async function findAdminRecipients(
  admin: ReturnType<typeof createAdminClient>,
  emails: string[]
): Promise<AdminRecipient[]> {
  if (emails.length === 0) return [];

  const emailSet = new Set(emails);
  const recipients = new Map<string, AdminRecipient>();
  for (let page = 1; page <= 15 && emailSet.size > 0; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) {
      throw new Error(`Không thể tìm tài khoản Admin: ${error.message}`);
    }

    const users = data.users ?? [];
    for (const user of users) {
      const email = user.email?.trim().toLowerCase();
      if (email && emailSet.has(email)) {
        recipients.set(user.id, { id: user.id, email });
        emailSet.delete(email);
      }
    }
    if (users.length < 1000) break;
  }
  return Array.from(recipients.values());
}

export async function notifyAdminEssential(
  payload: NotifyAdminEssentialPayload
): Promise<void> {
  try {
    const emails = Array.from(new Set(parseAdminEmails()));
    const adminPath = getSafeAdminPath(payload.adminPath);
    const appUrl = getEmailAppUrl();
    const adminUrl = `${appUrl}${adminPath}`;
    const jobs: Promise<unknown>[] = [];

    if (emails.length > 0) {
      const recipientsPromise = (async () => {
        const admin = createAdminClient();
        return { admin, recipients: await findAdminRecipients(admin, emails) };
      })();
      jobs.push(
        recipientsPromise.then(async ({ admin, recipients }) => {
          if (recipients.length === 0) {
            console.warn("[notifyAdminEssential] Không tìm thấy tài khoản Admin.");
            return;
          }
          await Promise.allSettled([
            Promise.resolve().then(() =>
              sendGroupPushTargets(
                recipients.map((recipient) => ({
                  userId: recipient.id,
                  title: payload.title,
                  body: payload.body,
                  url: adminPath,
                  tag: `tingvi-admin-${payload.event}`,
                }))
              )
            ),
            ...recipients.map((recipient) =>
              Promise.resolve().then(() =>
                createInAppNotification(admin, {
                  userId: recipient.id,
                  type: "general",
                  title: payload.title,
                  body: payload.body,
                  actionUrl: adminPath,
                  metadata: { event: payload.event },
                })
              )
            ),
          ]);
        })
      );

      const proOrderEmail = payload.proOrderEmail;
      if (payload.event === "pro_order_paid" && proOrderEmail) {
        const proOrderDetails = { ...proOrderEmail };
        jobs.push(
          ...emails.map((email) =>
            sendProOrderAdminNotificationEmail({
              ...proOrderDetails,
              to: email,
              adminPath,
              alertTitle: payload.title,
              alertBody: payload.body,
            }).then((result) => {
              if (!result.ok) {
                console.warn(
                  "[notifyAdminEssential] Không thể gửi email đơn Pro:",
                  result.message
                );
              }
            })
          )
        );
      } else {
        jobs.push(
          ...emails.map((email) =>
            sendAdminEssentialEmail({
              to: email,
              title: payload.title,
              body: payload.body,
              adminPath,
            }).then((result) => {
              if (!result.ok) {
                console.warn(
                  "[notifyAdminEssential] Không thể gửi email Admin:",
                  result.message
                );
              }
            })
          )
        );
      }
    }

    const discordWebhook = process.env.ADMIN_DISCORD_WEBHOOK_URL?.trim();
    if (discordWebhook) {
      jobs.push(
        Promise.resolve()
          .then(() =>
            fetch(discordWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                content: `**${payload.title}**\n${payload.body}\n${adminUrl}`,
              }),
              signal: AbortSignal.timeout(5000),
            })
          )
          .then((response) => {
            if (!response.ok) {
              throw new Error(`Discord Webhook trả về HTTP ${response.status}.`);
            }
          })
      );
    }

    const results = await Promise.allSettled(jobs);
    for (const result of results) {
      if (result.status === "rejected") {
        console.warn(
          "[notifyAdminEssential] Kênh thông báo thất bại:",
          result.reason
        );
      }
    }
  } catch (error) {
    console.warn("[notifyAdminEssential] Không thể gửi thông báo Admin:", error);
  }
}

export function scheduleAdminEssential(
  payload:
    | NotifyAdminEssentialPayload
    | (() => NotifyAdminEssentialPayload | Promise<NotifyAdminEssentialPayload>)
): void {
  try {
    after(async () => {
      try {
        const resolvedPayload =
          typeof payload === "function" ? await payload() : payload;
        await notifyAdminEssential(resolvedPayload);
      } catch (error) {
        console.warn("[scheduleAdminEssential] Thông báo Admin thất bại:", error);
      }
    });
  } catch (error) {
    console.warn("[scheduleAdminEssential] Không thể xếp lịch thông báo:", error);
  }
}
