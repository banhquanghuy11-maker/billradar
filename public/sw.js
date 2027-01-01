// TingVí Service Worker — Web Push & Notification Click Handler

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "TingVí — Nhắc hạn thanh toán",
    body: "Bạn có khoản chi định kỳ sắp đến hạn.",
    url: "/",
    tag: "tingvi-reminder",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  const targetUrlFromPayload =
    (payload && typeof payload.url === "string" && payload.url) ||
    (payload && payload.data && typeof payload.data.url === "string" && payload.data.url) ||
    "/";

  const options = {
    body: payload.body,
    icon: payload.icon || "/icons/icon-192.png",
    badge: payload.badge || "/icons/icon-192.png",
    tag: payload.tag || "tingvi-reminder",
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      url: targetUrlFromPayload,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl =
    (event.notification.data && event.notification.data.url) || "/";
  let parsedTarget;
  try {
    parsedTarget = new URL(rawUrl, self.location.origin);
  } catch {
    parsedTarget = new URL("/", self.location.origin);
  }
  const targetUrl = parsedTarget.href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(parsedTarget.origin) && "focus" in client) {
            if ("navigate" in client && client.url !== targetUrl) {
              return client
                .navigate(targetUrl)
                .then((navigated) =>
                  navigated && "focus" in navigated
                    ? navigated.focus()
                    : client.focus()
                )
                .catch(() =>
                  self.clients.openWindow
                    ? self.clients.openWindow(targetUrl)
                    : client.focus()
                );
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
