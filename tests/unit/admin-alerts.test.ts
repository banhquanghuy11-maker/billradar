import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  createAdminClientMock,
  createInAppNotificationMock,
  sendAdminEssentialEmailMock,
  sendGroupPushTargetsMock,
  sendProOrderAdminNotificationEmailMock,
  listUsersMock,
} = vi.hoisted(() => ({
  createAdminClientMock: vi.fn(),
  createInAppNotificationMock: vi.fn(),
  sendAdminEssentialEmailMock: vi.fn(),
  sendGroupPushTargetsMock: vi.fn(),
  sendProOrderAdminNotificationEmailMock: vi.fn(),
  listUsersMock: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: createAdminClientMock,
}));
vi.mock("@/lib/notifications/in-app", () => ({
  createInAppNotification: createInAppNotificationMock,
}));
vi.mock("@/lib/notifications/email", () => ({
  sendAdminEssentialEmail: sendAdminEssentialEmailMock,
  sendProOrderAdminNotificationEmail: sendProOrderAdminNotificationEmailMock,
}));
vi.mock("@/lib/groups/notify", () => ({
  sendGroupPushTargets: sendGroupPushTargetsMock,
}));

import {
  detectBudgetThresholdCrossing,
  notifyAdminEssential,
} from "@/lib/notifications/admin-alerts";

const originalAdminEmail = process.env.ADMIN_EMAIL;
const originalDiscordWebhook = process.env.ADMIN_DISCORD_WEBHOOK_URL;

describe("Admin essential alerts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_DISCORD_WEBHOOK_URL;
    createAdminClientMock.mockReturnValue({
      auth: { admin: { listUsers: listUsersMock } },
    });
    listUsersMock.mockResolvedValue({
      data: {
        users: [{ id: "admin-id", email: "admin@tingvi.app" }],
      },
      error: null,
    });
    createInAppNotificationMock.mockResolvedValue(undefined);
    sendAdminEssentialEmailMock.mockResolvedValue({ ok: true });
    sendProOrderAdminNotificationEmailMock.mockResolvedValue({ ok: true });
    sendGroupPushTargetsMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = originalAdminEmail;
    if (originalDiscordWebhook === undefined) {
      delete process.env.ADMIN_DISCORD_WEBHOOK_URL;
    } else {
      process.env.ADMIN_DISCORD_WEBHOOK_URL = originalDiscordWebhook;
    }
    vi.unstubAllGlobals();
  });

  it("không ném lỗi khi thiếu ADMIN_EMAIL và Discord webhook", async () => {
    await expect(
      notifyAdminEssential({
        event: "payout_requested",
        title: "Quà mới",
        body: "Có yêu cầu nhận quà.",
        adminPath: "/admin",
      })
    ).resolves.toBeUndefined();
    expect(createAdminClientMock).not.toHaveBeenCalled();
  });

  it("vẫn chạy an toàn khi thiếu Discord webhook", async () => {
    process.env.ADMIN_EMAIL = "admin@tingvi.app";
    await expect(
      notifyAdminEssential({
        event: "payout_requested",
        title: "Quà mới",
        body: "Có yêu cầu nhận quà.",
        adminPath: "/admin",
      })
    ).resolves.toBeUndefined();
    expect(sendAdminEssentialEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: "admin@tingvi.app" })
    );
    expect(sendGroupPushTargetsMock).toHaveBeenCalledTimes(1);
    expect(createInAppNotificationMock).toHaveBeenCalledTimes(1);
  });

  it("không làm lỗi khi các kênh thông báo gặp sự cố", async () => {
    process.env.ADMIN_EMAIL = "admin@tingvi.app";
    process.env.ADMIN_DISCORD_WEBHOOK_URL = "https://discord.example/webhook";
    sendAdminEssentialEmailMock.mockRejectedValueOnce(new Error("SMTP offline"));
    sendGroupPushTargetsMock.mockRejectedValueOnce(new Error("Push offline"));
    createInAppNotificationMock.mockRejectedValueOnce(new Error("DB offline"));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Discord offline")));
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      notifyAdminEssential({
        event: "payout_requested",
        title: "Quà mới",
        body: "Có yêu cầu nhận quà.",
        adminPath: "/admin",
      })
    ).resolves.toBeUndefined();
    expect(warning).toHaveBeenCalled();
    warning.mockRestore();
  });

  it("chỉ báo một lần cho mỗi lần vượt mốc 80% hoặc 100%", () => {
    expect(detectBudgetThresholdCrossing(70, 80, 100)).toBe("warning");
    expect(detectBudgetThresholdCrossing(80, 95, 100)).toBeNull();
    expect(detectBudgetThresholdCrossing(95, 100, 100)).toBe("limit");
    expect(detectBudgetThresholdCrossing(70, 105, 100)).toBe("limit");
    expect(detectBudgetThresholdCrossing(0, 100, 0)).toBeNull();
  });
});
