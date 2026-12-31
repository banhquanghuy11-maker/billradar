import nodemailer from "nodemailer";
import type { ItemType } from "@/types/database";
import { getEmailAppUrl, normalizeAppUrl } from "@/lib/app-url";
import { parseAdminEmails } from "@/lib/auth/admin";
import {
  DEFAULT_TIMEZONE,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getGmailCredentials(): { user: string; pass: string } | null {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) {
    return null;
  }
  return { user, pass };
}

export function isEmailConfigured(): boolean {
  return getGmailCredentials() !== null;
}

export interface ReminderEmailParams {
  to: string;
  fullName?: string | null;
  groupName?: string | null;
  itemName: string;
  itemType: ItemType;
  amount: number;
  myShare: number;
  splitCount: number;
  dueDate: string;
  daysLeft: number;
  paymentSource?: string | null;
  cancelUrl?: string | null;
  appUrl?: string;
}

export async function sendReminderEmail(
  params: ReminderEmailParams
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  const credentials = getGmailCredentials();
  if (!credentials) {
    return {
      ok: false,
      message: "Chưa cấu hình đầy đủ GMAIL_USER và GMAIL_APP_PASSWORD.",
    };
  }

  const from = `TingVí <${credentials.user}>`;
  const dueText = formatDisplayDate(params.dueDate);
  const isTrial = params.itemType === "trial";

  const urgencyLabel =
    params.daysLeft === 0
      ? "HÔM NAY"
      : params.daysLeft === 1
        ? "NGÀY MAI"
        : `Còn ${params.daysLeft} ngày`;

  const trimmedGroupName = params.groupName?.trim() || null;
  const subject = trimmedGroupName
    ? isTrial
      ? `[${trimmedGroupName}] ${urgencyLabel}: Gói dùng thử "${params.itemName}" sắp hết hạn!`
      : `[${trimmedGroupName}] ${params.itemName} sắp đến hạn (phần bạn: ${formatVND(params.myShare)})`
    : isTrial
      ? `[TingVí] ${urgencyLabel}: Gói dùng thử "${params.itemName}" sắp hết hạn!`
      : `[TingVí] ${urgencyLabel}: Đến hạn đóng "${params.itemName}" (${formatVND(params.myShare)})`;

  const greeting = params.fullName
    ? `Chào ${escapeHtml(params.fullName)},`
    : "Chào bạn,";

  const safeGroupName = trimmedGroupName ? escapeHtml(trimmedGroupName) : null;
  const safeName = escapeHtml(params.itemName);
  const safeSource = params.paymentSource
    ? escapeHtml(params.paymentSource)
    : "Chưa cập nhật";
  const resolvedAppUrl =
    (params.appUrl ? normalizeAppUrl(params.appUrl) : null) ?? getEmailAppUrl();
  const safeAppUrl = escapeHtml(resolvedAppUrl);
  const safeCancelUrl = params.cancelUrl ? escapeHtml(params.cancelUrl) : null;

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; color: #111827;">
    <div style="background: #10b981; color: #ffffff; padding: 16px 20px; border-radius: 14px 14px 0 0;">
      <strong style="font-size: 18px;">TingVí</strong>
      <div style="font-size: 12px; opacity: 0.92; margin-top: 2px;">Nhắc kịp hạn, ví luôn an toàn</div>
    </div>
    <div style="border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 20px; background: #ffffff;">
      <p style="margin: 0 0 12px;">${greeting}</p>
      ${
        safeGroupName
          ? `<div style="margin: 0 0 12px;"><span style="display: inline-block; background: #fdf2f8; color: #be185d; border: 1px solid #fbcfe8; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;">Nhóm chung: ${safeGroupName}</span></div>`
          : ""
      }
      <p style="margin: 0 0 16px; line-height: 1.5;">
        ${
          isTrial
            ? `Gói dùng thử <strong>${safeName}</strong> sẽ hết hạn vào <strong>${dueText}</strong> (${escapeHtml(urgencyLabel)}). Hãy hủy ngay nếu bạn không có nhu cầu gia hạn để tránh bị trừ tiền tự động.`
            : `Khoản <strong>${safeName}</strong> sẽ đến hạn vào <strong>${dueText}</strong> (${escapeHtml(urgencyLabel)}).`
        }
      </p>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 14px; background: #f9fafb; border-radius: 8px;">
        <tr>
          <td style="padding: 8px 12px; color: #6b7280;">Phần của bạn</td>
          <td style="padding: 8px 12px; text-align: right; font-weight: 700; color: #059669;">${escapeHtml(formatVND(params.myShare))}</td>
        </tr>
        ${
          params.splitCount > 1
            ? `<tr>
                <td style="padding: 8px 12px; color: #6b7280;">Tổng hóa đơn (chia ${params.splitCount})</td>
                <td style="padding: 8px 12px; text-align: right;">${escapeHtml(formatVND(params.amount))}</td>
              </tr>`
            : ""
        }
        <tr>
          <td style="padding: 8px 12px; color: #6b7280;">Nguồn thanh toán</td>
          <td style="padding: 8px 12px; text-align: right;">${safeSource}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; color: #6b7280;">Ngày đến hạn</td>
          <td style="padding: 8px 12px; text-align: right; font-weight: 600;">${dueText}</td>
        </tr>
      </table>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <a href="${safeAppUrl}" style="display: inline-block; background: #10b981; color: #ffffff; text-decoration: none; padding: 10px 16px; border-radius: 10px; font-weight: 700; font-size: 14px;">
          Mở TingVí
        </a>
        ${
          isTrial && safeCancelUrl
            ? `<a href="${safeCancelUrl}" style="display: inline-block; background: #dc2626; color: #ffffff; text-decoration: none; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 14px;">
                Mở link hủy ngay
              </a>`
            : ""
        }
      </div>
    </div>
  </div>`;

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: credentials.user,
        pass: credentials.pass,
      },
    });

    const info = await transporter.sendMail({
      from,
      to: params.to,
      subject,
      html,
    });

    return { ok: true, id: info.messageId };
  } catch (err) {
    console.error("[email] Gửi email qua Gmail SMTP thất bại:", err);
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Gửi email qua Gmail SMTP thất bại.",
    };
  }
}

export type FeedbackCategory = "bug" | "feature" | "other";

const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: "Báo lỗi",
  feature: "Góp ý tính năng",
  other: "Khác",
};

export interface FeedbackEmailParams {
  category: FeedbackCategory;
  message: string;
  senderName?: string | null;
  senderEmail: string;
  userAgent?: string | null;
  sentAt?: Date;
}

/**
 * Gửi email góp ý / báo lỗi từ người dùng thẳng về hộp thư Admin (email đầu tiên trong ADMIN_EMAIL, fallback về GMAIL_USER).
 */
export async function sendFeedbackEmail(
  params: FeedbackEmailParams
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  const credentials = getGmailCredentials();
  if (!credentials) {
    return {
      ok: false,
      message: "Máy chủ chưa cấu hình Gmail SMTP để nhận góp ý.",
    };
  }

  const adminEmails = parseAdminEmails();
  const recipient = adminEmails[0] || credentials.user;
  const from = `TingVí <${credentials.user}>`;

  const categoryLabel =
    FEEDBACK_CATEGORY_LABELS[params.category] ?? FEEDBACK_CATEGORY_LABELS.other;
  const senderDisplay = params.senderName?.trim()
    ? `${params.senderName.trim()} (${params.senderEmail})`
    : params.senderEmail;

  const sentTimeVn = new Intl.DateTimeFormat("vi-VN", {
    timeZone: DEFAULT_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(params.sentAt ?? new Date());

  const subject = `[TingVí Góp ý] ${categoryLabel} từ ${params.senderName?.trim() || params.senderEmail}`;

  const safeCategory = escapeHtml(categoryLabel);
  const safeMessage = escapeHtml(params.message.trim());
  const safeSender = escapeHtml(senderDisplay);
  const safeTime = escapeHtml(sentTimeVn);
  const safeAgent = escapeHtml(
    params.userAgent?.trim() || "Không xác định"
  );

  const badgeBg =
    params.category === "bug"
      ? "#fee2e2; color: #b91c1c"
      : params.category === "feature"
        ? "#dcfce7; color: #15803d"
        : "#f1f5f9; color: #334155";

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; color: #111827;">
    <div style="background: #10b981; color: #ffffff; padding: 16px 20px; border-radius: 14px 14px 0 0;">
      <strong style="font-size: 18px;">TingVí — Hộp thư Góp ý &amp; Báo lỗi</strong>
      <div style="font-size: 12px; opacity: 0.92; margin-top: 2px;">Phản hồi gửi trực tiếp từ ứng dụng TingVí</div>
    </div>
    <div style="border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 20px; background: #ffffff;">
      <div style="margin-bottom: 14px;">
        <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; background: ${badgeBg};">
          ${safeCategory}
        </span>
      </div>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; white-space: pre-wrap; line-height: 1.6; font-size: 14px; color: #0f172a;">${safeMessage}</div>

      <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #475569;">
        <tr>
          <td style="padding: 6px 0; font-weight: 600; width: 140px; vertical-align: top;">Người gửi</td>
          <td style="padding: 6px 0; color: #0f172a;">${safeSender}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; font-weight: 600; vertical-align: top;">Thời gian (VN)</td>
          <td style="padding: 6px 0; color: #0f172a;">${safeTime}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; font-weight: 600; vertical-align: top;">Trình duyệt / Thiết bị</td>
          <td style="padding: 6px 0; word-break: break-word;">${safeAgent}</td>
        </tr>
      </table>
    </div>
  </div>`;

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: credentials.user,
        pass: credentials.pass,
      },
    });

    const info = await transporter.sendMail({
      from,
      to: recipient,
      replyTo: params.senderEmail,
      subject,
      html,
    });

    return { ok: true, id: info.messageId };
  } catch (err) {
    console.error("[email] Gửi email góp ý qua Gmail SMTP thất bại:", err);
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Không thể gửi góp ý lúc này. Vui lòng thử lại sau.",
    };
  }
}
