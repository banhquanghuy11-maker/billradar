import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sendMailMock, createTransportMock } = vi.hoisted(() => {
  const sendMail = vi.fn();
  const createTransport = vi.fn(() => ({
    sendMail,
  }));
  return {
    sendMailMock: sendMail,
    createTransportMock: createTransport,
  };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: createTransportMock,
  },
}));

import {
  isEmailConfigured,
  sendFeedbackEmail,
  sendReminderEmail,
  type ReminderEmailParams,
} from "@/lib/notifications/email";

const SAMPLE_EMAIL_PARAMS: ReminderEmailParams = {
  to: "student@example.com",
  fullName: "Minh Anh",
  itemName: "Tiền phòng trọ",
  itemType: "fixed_bill",
  amount: 3_000_000,
  myShare: 1_500_000,
  splitCount: 2,
  dueDate: "2026-05-05",
  daysLeft: 1,
  paymentSource: "Chuyển khoản MB Bank",
  cancelUrl: null,
  appUrl: "https://tingvi.example.com",
};

describe("Gmail SMTP email sender (nodemailer)", () => {
  const originalUser = process.env.GMAIL_USER;
  const originalPass = process.env.GMAIL_APP_PASSWORD;
  const originalAdmin = process.env.ADMIN_EMAIL;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    delete process.env.ADMIN_EMAIL;
  });

  afterEach(() => {
    if (originalUser === undefined) {
      delete process.env.GMAIL_USER;
    } else {
      process.env.GMAIL_USER = originalUser;
    }
    if (originalPass === undefined) {
      delete process.env.GMAIL_APP_PASSWORD;
    } else {
      process.env.GMAIL_APP_PASSWORD = originalPass;
    }
    if (originalAdmin === undefined) {
      delete process.env.ADMIN_EMAIL;
    } else {
      process.env.ADMIN_EMAIL = originalAdmin;
    }
  });

  it("nhận diện đúng trạng thái cấu hình GMAIL_USER và GMAIL_APP_PASSWORD", () => {
    expect(isEmailConfigured()).toBe(false);

    process.env.GMAIL_USER = "tingvi.bot@gmail.com";
    expect(isEmailConfigured()).toBe(false);

    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    expect(isEmailConfigured()).toBe(true);
  });

  it("trả lỗi gọn và không ném exception khi thiếu biến môi trường Gmail", async () => {
    const res = await sendReminderEmail(SAMPLE_EMAIL_PARAMS);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.message).toContain("GMAIL_USER");
    }
    expect(createTransportMock).not.toHaveBeenCalled();
  });

  it("gửi email qua Gmail SMTP với trường from chuẩn TingVí và giữ nguyên nội dung HTML", async () => {
    process.env.GMAIL_USER = "tingvi.mailer@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcdefghijklmnop";
    sendMailMock.mockResolvedValueOnce({ messageId: "<msg-123@gmail.com>" });

    const res = await sendReminderEmail(SAMPLE_EMAIL_PARAMS);

    expect(res).toEqual({ ok: true, id: "<msg-123@gmail.com>" });
    expect(createTransportMock).toHaveBeenCalledWith({
      service: "gmail",
      auth: {
        user: "tingvi.mailer@gmail.com",
        pass: "abcdefghijklmnop",
      },
    });
    expect(sendMailMock).toHaveBeenCalledTimes(1);

    const mailOptions = sendMailMock.mock.calls[0][0];
    expect(mailOptions.from).toBe("TingVí <tingvi.mailer@gmail.com>");
    expect(mailOptions.to).toBe("student@example.com");
    expect(mailOptions.subject).toContain("[TingVí]");
    expect(mailOptions.subject).toContain("Tiền phòng trọ");
    expect(mailOptions.html).toContain("Nhắc kịp hạn, ví luôn an toàn");
    expect(mailOptions.html).toContain("Mở TingVí");
    expect(mailOptions.html).toContain("Chuyển khoản MB Bank");
  });

  it("bắt lỗi SMTP gọn gàng để không làm gián đoạn luồng Web Push", async () => {
    process.env.GMAIL_USER = "tingvi.mailer@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "wrong-password";
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    sendMailMock.mockRejectedValueOnce(new Error("Invalid login: 535-5.7.8"));

    const res = await sendReminderEmail(SAMPLE_EMAIL_PARAMS);

    expect(res).toEqual({
      ok: false,
      message: "Invalid login: 535-5.7.8",
    });
    errorSpy.mockRestore();
  });

  it("gửi email góp ý tới email đầu tiên trong ADMIN_EMAIL (fallback GMAIL_USER) kèm replyTo và User-Agent", async () => {
    process.env.GMAIL_USER = "tingvi.bot@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcdefghijklmnop";
    process.env.ADMIN_EMAIL = "owner@gmail.com, second@gmail.com";
    sendMailMock.mockResolvedValueOnce({ messageId: "<fb-1@gmail.com>" });

    const res = await sendFeedbackEmail({
      category: "bug",
      message: "Nút chia QR trên Safari hơi nhỏ một chút nhé!",
      senderName: "Minh Anh",
      senderEmail: "user@example.com",
      userAgent: "Mozilla/5.0 iPhone Safari",
    });

    expect(res).toEqual({ ok: true, id: "<fb-1@gmail.com>" });
    const opts = sendMailMock.mock.calls[0][0];
    expect(opts.from).toBe("TingVí <tingvi.bot@gmail.com>");
    expect(opts.to).toBe("owner@gmail.com");
    expect(opts.replyTo).toBe("user@example.com");
    expect(opts.subject).toContain("Báo lỗi");
    expect(opts.html).toContain("Nút chia QR trên Safari");
    expect(opts.html).toContain("Mozilla/5.0 iPhone Safari");
  });

  it("gửi email nhắc hạn khoản Nhóm chung với tiêu đề có [Tên Nhóm] và số tiền phần bạn", async () => {
    process.env.GMAIL_USER = "tingvi.mailer@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcdefghijklmnop";
    sendMailMock.mockResolvedValueOnce({ messageId: "<grp-1@gmail.com>" });

    const res = await sendReminderEmail({
      ...SAMPLE_EMAIL_PARAMS,
      groupName: "Phòng trọ 302",
      amount: 6_000_000,
      myShare: 1_500_000,
      splitCount: 4,
    });

    expect(res).toEqual({ ok: true, id: "<grp-1@gmail.com>" });
    const opts = sendMailMock.mock.calls[0][0];
    expect(opts.subject).toContain("[Phòng trọ 302]");
    expect(opts.subject).toContain("Tiền phòng trọ");
    expect(opts.subject).toContain("phần bạn:");
    expect(opts.html).toContain("Nhóm chung: Phòng trọ 302");
  });

  it("gửi email nhắc hạn hóa đơn biến động ghi rõ mức tạm tính và gợi ý chốt số thực", async () => {
    process.env.GMAIL_USER = "tingvi.mailer@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcdefghijklmnop";
    sendMailMock.mockResolvedValueOnce({ messageId: "<var-1@gmail.com>" });

    const res = await sendReminderEmail({
      ...SAMPLE_EMAIL_PARAMS,
      itemName: "Điện & Nước",
      amount: 500_000,
      myShare: 500_000,
      splitCount: 1,
      isVariableAmount: true,
    });

    expect(res).toEqual({ ok: true, id: "<var-1@gmail.com>" });
    const opts = sendMailMock.mock.calls[0][0];
    expect(opts.subject).toContain("tạm tính");
    expect(opts.html).toContain("tạm tính");
    expect(opts.html).toContain("chốt số thực tế");
  });
});
