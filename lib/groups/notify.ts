import { createAdminClient } from "@/lib/supabase/admin";
import { getEmailAppUrl } from "@/lib/app-url";
import {
  isWebPushConfigured,
  sendWebPush,
  type StoredPushSubscription,
} from "@/lib/notifications/push";

export interface GroupPushTarget {
  userId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/**
 * Gửi thông báo Web Push chạy ngầm tới danh sách thành viên trong nhóm.
 * Tự động lọc bỏ user đã tắt push và dọn subscription chết (404/410).
 */
export async function sendGroupPushTargets(
  targets: GroupPushTarget[]
): Promise<void> {
  if (targets.length === 0 || !isWebPushConfigured()) return;

  try {
    const admin = createAdminClient();
    const userIds = Array.from(new Set(targets.map((t) => t.userId)));
    const [profilesRes, subsRes] = await Promise.all([
      admin
        .from("profiles")
        .select("id, push_notifications")
        .in("id", userIds),
      admin
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth")
        .in("user_id", userIds),
    ]);

    const disabledSet = new Set(
      (profilesRes.data ?? [])
        .filter((p) => p.push_notifications === false)
        .map((p) => p.id)
    );

    const subsByUser = new Map<string, StoredPushSubscription[]>();
    for (const s of subsRes.data ?? []) {
      if (disabledSet.has(s.user_id)) continue;
      const list = subsByUser.get(s.user_id) ?? [];
      list.push({
        id: s.id,
        endpoint: s.endpoint,
        p256dh: s.p256dh,
        auth: s.auth,
      });
      subsByUser.set(s.user_id, list);
    }

    const baseUrl = getEmailAppUrl();
    const staleSubIds: string[] = [];
    const jobs: Array<Promise<void>> = [];

    for (const target of targets) {
      const subs = subsByUser.get(target.userId) ?? [];
      for (const sub of subs) {
        jobs.push(
          sendWebPush(sub, {
            title: target.title,
            body: target.body,
            url: target.url
              ? target.url.startsWith("http")
                ? target.url
                : `${baseUrl}${target.url}`
              : `${baseUrl}/groups`,
            tag: target.tag ?? "tingvi-group",
          }).then((res) => {
            if (!res.ok && res.gone) {
              staleSubIds.push(sub.id);
            }
          })
        );
      }
    }

    await Promise.allSettled(jobs);

    if (staleSubIds.length > 0) {
      await admin
        .from("push_subscriptions")
        .delete()
        .in("id", staleSubIds);
    }
  } catch (err) {
    console.warn("[sendGroupPushTargets] background push warning:", err);
  }
}
