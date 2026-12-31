"use client";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupportedInBrowser(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/**
 * Đăng ký Web Push trên thiết bị hiện tại và lưu subscription lên API /api/push/subscribe.
 * Dùng chung giữa trang Cài đặt và Onboarding Wizard bước 3.
 */
export async function enableWebPushOnDevice(
  knownVapidKey?: string | null
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  if (!isWebPushSupportedInBrowser()) {
    return {
      ok: false,
      message:
        "Trình duyệt này chưa hỗ trợ Web Push. Nếu dùng iPhone/iPad, hãy cài TingVí ra Màn hình chính trước rồi bật lại nhé!",
    };
  }

  try {
    let vapidKey =
      knownVapidKey?.trim() ||
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
      null;

    if (!vapidKey) {
      const metaRes = await fetch("/api/push/subscribe", { cache: "no-store" });
      if (metaRes.ok) {
        const meta = await metaRes.json();
        if (meta.vapid_public_key) {
          vapidKey = String(meta.vapid_public_key);
        }
      }
    }

    if (!vapidKey) {
      return {
        ok: false,
        message:
          "Máy chủ chưa cấu hình khóa VAPID (NEXT_PUBLIC_VAPID_PUBLIC_KEY). Bạn vẫn có thể nhận nhắc hạn qua Email.",
      };
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return {
        ok: false,
        message:
          "Bạn đã từ chối quyền thông báo. Hãy bật lại quyền Thông báo trong cài đặt trình duyệt.",
      };
    }

    const reg =
      (await navigator.serviceWorker.getRegistration("/sw.js")) ||
      (await navigator.serviceWorker.register("/sw.js"));
    await navigator.serviceWorker.ready;

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
    }

    const subJson = subscription.toJSON();
    if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
      return {
        ok: false,
        message: "Không lấy được khóa Web Push từ trình duyệt.",
      };
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: subJson.endpoint,
        keys: {
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
        },
        userAgent: navigator.userAgent,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        message: data.error || "Không thể đăng ký Web Push lúc này.",
      };
    }

    return {
      ok: true,
      message: "Đã bật chuông nhắc Web Push thành công cho thiết bị này!",
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Không thể bật thông báo đẩy lúc này.",
    };
  }
}
