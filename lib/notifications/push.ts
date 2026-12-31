import { sendNotification } from "web-push";
import { getEmailAppUrl } from "@/lib/app-url";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
}

export interface StoredPushSubscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function getVapidConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:support@tingvi.app";

  if (!publicKey || !privateKey) {
    return null;
  }

  return { publicKey, privateKey, subject };
}

export function isWebPushConfigured(): boolean {
  return getVapidConfig() !== null;
}

export async function sendWebPush(
  subscription: StoredPushSubscription,
  payload: PushPayload
): Promise<
  | { ok: true }
  | { ok: false; gone: boolean; statusCode?: number; message: string }
> {
  const config = getVapidConfig();
  if (!config) {
    return {
      ok: false,
      gone: false,
      message: "Chưa cấu hình VAPID keys cho Web Push.",
    };
  }

  try {
    await sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify({
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        url: getEmailAppUrl(),
        ...payload,
      }),
      {
        TTL: 60 * 60 * 12,
        vapidDetails: {
          subject: config.subject,
          publicKey: config.publicKey,
          privateKey: config.privateKey,
        },
      }
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    const message =
      err instanceof Error ? err.message : "Gửi Web Push thất bại.";
    const gone = statusCode === 404 || statusCode === 410;

    return {
      ok: false,
      gone,
      statusCode,
      message,
    };
  }
}
