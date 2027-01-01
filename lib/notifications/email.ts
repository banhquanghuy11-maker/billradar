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

export interface AdminEssentialEmailParams {
  to: string;
  title: string;
  body: string;
  adminPath: string;
}

export async function sendAdminEssentialEmail(
  params: AdminEssentialEmailParams
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  const credentials = getGmailCredentials();
  if (!credentials) {
    return {
      ok: false,
      message: "Chưa cấu hình đầy đủ GMAIL_USER và GMAIL_APP_PASSWORD.",
    };
  }

  const safePath =
    params.adminPath.startsWith("/") && !params.adminPath.startsWith("//")
      ? params.adminPath
      : "/admin";
  const adminUrl = `${getEmailAppUrl()}${safePath}`;
  const subject = `[TingVí Admin] ${params.title}`;
  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; color: #111827;">
    <div style="background: #10b981; color: #ffffff; padding: 16px 20px; border-radius: 14px 14px 0 0;">
      <strong style="font-size: 18px;">${escapeHtml(params.title)}</strong>
    </div>
    <div style="border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 20px; background: #ffffff;">
      <p style="margin: 0 0 18px; line-height: 1.5; white-space: pre-wrap;">${escapeHtml(params.body)}</p>
      <a href="${escapeHtml(adminUrl)}" style="display: inline-block; background: #10b981; color: #ffffff; text-decoration: none; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 14px;">Mở Trang Quản trị</a>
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
      from: `TingVí <${credentials.user}>`,
      to: params.to,
      subject,
      html,
    });
    return { ok: true, id: info.messageId };
  } catch (err) {
    console.error("[email] Gửi email thông báo Admin thất bại:", err);
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Không thể gửi email thông báo Admin.",
    };
  }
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
  isVariableAmount?: boolean;
  dueDate: string;
  daysLeft: number;
  paymentSource?: string | null;
  cancelUrl?: string | null;
  appUrl?: string;
  reminderKind?: "installment" | "debt";
  periodLabel?: string;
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
  const isVariable = !isTrial && Boolean(params.isVariableAmount);
  const shareDisplay = isVariable
    ? `~${formatVND(params.myShare)} (tạm tính)`
    : formatVND(params.myShare);

  const urgencyLabel =
    params.daysLeft === 0
      ? "HÔM NAY"
      : params.daysLeft === 1
        ? "NGÀY MAI"
        : `Còn ${params.daysLeft} ngày`;
  const obligationKind =
    params.reminderKind === "installment" ? "Kỳ trả góp" : "Khoản Vay & Nợ";
  const safePeriodLabel = params.periodLabel
    ? ` ${escapeHtml(params.periodLabel)}`
    : "";
  const trimmedGroupName = params.groupName?.trim() || null;
  const subject = params.reminderKind
    ? `[TingVí] ${urgencyLabel}: ${obligationKind} "${params.itemName}" (${shareDisplay})`
    : trimmedGroupName
    ? isTrial
      ? `[${trimmedGroupName}] ${urgencyLabel}: Gói dùng thử "${params.itemName}" sắp hết hạn!`
      : `[${trimmedGroupName}] ${params.itemName} sắp đến hạn (phần bạn: ${shareDisplay})`
    : isTrial
      ? `[TingVí] ${urgencyLabel}: Gói dùng thử "${params.itemName}" sắp hết hạn!`
      : isVariable
        ? `[TingVí] ${urgencyLabel}: Sắp tới hạn "${params.itemName}" (${shareDisplay})`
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
          params.reminderKind
            ? `${obligationKind} <strong>${safeName}</strong>${safePeriodLabel} sẽ đến hạn vào <strong>${dueText}</strong> (${escapeHtml(urgencyLabel)}).`
            : isTrial
            ? `Gói dùng thử <strong>${safeName}</strong> sẽ hết hạn vào <strong>${dueText}</strong> (${escapeHtml(urgencyLabel)}). Hãy hủy ngay nếu bạn không có nhu cầu gia hạn để tránh bị trừ tiền tự động.`
            : isVariable
              ? `Khoản <strong>${safeName}</strong> sẽ đến hạn vào <strong>${dueText}</strong> (${escapeHtml(urgencyLabel)}). Số tiền hiện tại là mức tạm tính — chạm <strong>Mở TingVí</strong> để chốt số thực tế tháng này.`
              : `Khoản <strong>${safeName}</strong> sẽ đến hạn vào <strong>${dueText}</strong> (${escapeHtml(urgencyLabel)}).`
        }
      </p>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 14px; background: #f9fafb; border-radius: 8px;">
        <tr>
          <td style="padding: 8px 12px; color: #6b7280;">${params.reminderKind ? "Số tiền đến hạn" : "Phần của bạn"}</td>
          <td style="padding: 8px 12px; text-align: right; font-weight: 700; color: #059669;">${escapeHtml(shareDisplay)}</td>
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

export interface ProOrderAdminEmailParams {
  to?: string;
  orderId: string;
  planName: string;
  amount: number;
  transferCode: string;
  buyerName?: string | null;
  buyerEmail: string;
  createdAt?: Date;
  /** Link Duyệt nhanh có chữ ký HMAC (tùy chọn) */
  approveUrl?: string | null;
  /** Link Từ chối nhanh có chữ ký HMAC (tùy chọn) */
  rejectUrl?: string | null;
  adminPath?: string;
  alertTitle?: string;
  alertBody?: string;
}

/**
 * Gửi email thông báo cho Admin khi có người dùng bấm "Tôi đã chuyển khoản" nâng cấp TingVí Pro.
 */
export async function sendProOrderAdminNotificationEmail(
  params: ProOrderAdminEmailParams
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  const credentials = getGmailCredentials();
  if (!credentials) {
    return {
      ok: false,
      message: "Chưa cấu hình đầy đủ GMAIL_USER và GMAIL_APP_PASSWORD.",
    };
  }

  const adminEmails = parseAdminEmails();
  const recipient = params.to?.trim() || adminEmails[0] || credentials.user;
  const from = `TingVí <${credentials.user}>`;
  const appUrl = getEmailAppUrl();
  const safeAdminPath =
    params.adminPath?.startsWith("/") && !params.adminPath.startsWith("//")
      ? params.adminPath
      : "/admin?tab=pro";
  const adminOrdersUrl = `${appUrl}${safeAdminPath}`;

  const amountText = formatVND(params.amount);
  const subject =
    params.alertTitle ??
    `[TingVí Pro] Đơn mới ${amountText} - ${params.transferCode}`;

  const timeVn = new Intl.DateTimeFormat("vi-VN", {
    timeZone: DEFAULT_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(params.createdAt ?? new Date());

  const buyerDisplay = params.buyerName?.trim()
    ? `${params.buyerName.trim()} (${params.buyerEmail})`
    : params.buyerEmail;

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 20px; color: #111827;">
    <div style="background: linear-gradient(135deg, #10b981, #ec4899); color: #ffffff; padding: 18px 20px; border-radius: 14px 14px 0 0;">
      <strong style="font-size: 18px;">TingVí Pro — Có đơn nâng cấp mới!</strong>
      <div style="font-size: 12px; opacity: 0.94; margin-top: 2px;">Người dùng vừa xác nhận đã chuyển khoản VietQR</div>
    </div>
    <div style="border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 20px; background: #ffffff;">
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 14px; background: #f9fafb; border-radius: 10px;">
        <tr>
          <td style="padding: 9px 12px; color: #6b7280;">Người mua</td>
          <td style="padding: 9px 12px; text-align: right; font-weight: 700;">${escapeHtml(buyerDisplay)}</td>
        </tr>
        <tr>
          <td style="padding: 9px 12px; color: #6b7280;">Gói nâng cấp</td>
          <td style="padding: 9px 12px; text-align: right; font-weight: 700;">${escapeHtml(params.planName)}</td>
        </tr>
        <tr>
          <td style="padding: 9px 12px; color: #6b7280;">Số tiền</td>
          <td style="padding: 9px 12px; text-align: right; font-weight: 800; color: #059669; font-size: 16px;">${escapeHtml(amountText)}</td>
        </tr>
        <tr>
          <td style="padding: 9px 12px; color: #6b7280;">Nội dung CK</td>
          <td style="padding: 9px 12px; text-align: right; font-family: monospace; font-weight: 800; color: #be185d;">${escapeHtml(params.transferCode)}</td>
        </tr>
        <tr>
          <td style="padding: 9px 12px; color: #6b7280;">Thời gian (VN)</td>
          <td style="padding: 9px 12px; text-align: right;">${escapeHtml(timeVn)}</td>
        </tr>
      </table>

      <p style="margin: 0 0 16px; font-size: 13px; color: #4b5563; line-height: 1.5; white-space: pre-wrap;">
        ${params.alertBody ? escapeHtml(params.alertBody) : `Kiểm tra biến động số dư Vietcombank đúng mã <strong>${escapeHtml(params.transferCode)}</strong> rồi bấm duyệt 1 chạm ngay trong email để kích hoạt TingVí Pro cho người dùng.`}
      </p>

      ${
        params.approveUrl && params.rejectUrl
          ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; margin: 0 0 12px;">
        <tr>
          <td style="padding: 0 0 10px;">
            <a href="${escapeHtml(params.approveUrl)}" style="display: block; background: #10b981; color: #ffffff; text-decoration: none; padding: 14px 18px; border-radius: 12px; border-bottom: 4px solid #047857; font-weight: 800; font-size: 16px; text-align: center;">
              ✅ Duyệt đơn ngay
            </a>
          </td>
        </tr>
        <tr>
          <td>
            <a href="${escapeHtml(params.rejectUrl)}" style="display: block; background: #ffffff; color: #dc2626; text-decoration: none; padding: 11px 18px; border-radius: 12px; border: 2px solid #e5e7eb; font-weight: 700; font-size: 14px; text-align: center;">
              ❌ Từ chối đơn
            </a>
          </td>
        </tr>
      </table>
      <p style="margin: 0; font-size: 12px; color: #6b7280; line-height: 1.5; text-align: center;">
        Hoặc <a href="${escapeHtml(adminOrdersUrl)}" style="color: #059669; font-weight: 700;">mở trang Quản trị (/admin)</a> · Liên kết nhanh có hiệu lực trong 72 giờ.
      </p>`
          : `<a href="${escapeHtml(adminOrdersUrl)}" style="display: inline-block; background: #10b981; color: #ffffff; text-decoration: none; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 14px;">
        Mở Trang Quản trị duyệt đơn
      </a>`
      }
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
      replyTo: params.buyerEmail,
      subject,
      html,
    });

    return { ok: true, id: info.messageId };
  } catch (err) {
    console.error("[email] Gửi email thông báo đơn Pro cho Admin thất bại:", err);
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Không thể gửi email thông báo cho Admin.",
    };
  }
}

export interface ProApprovedUserEmailParams {
  to: string;
  fullName?: string | null;
  planName: string;
  expiresAtLabel: string;
  transferCode: string;
}

/**
 * Gửi email chúc mừng tới người mua khi Admin duyệt đơn kích hoạt TingVí Pro thành công.
 */
export async function sendProApprovedUserEmail(
  params: ProApprovedUserEmailParams
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  const credentials = getGmailCredentials();
  if (!credentials) {
    return {
      ok: false,
      message: "Chưa cấu hình đầy đủ GMAIL_USER và GMAIL_APP_PASSWORD.",
    };
  }

  const from = `TingVí <${credentials.user}>`;
  const appUrl = getEmailAppUrl();
  const greeting = params.fullName?.trim()
    ? `Chào ${escapeHtml(params.fullName.trim())},`
    : "Chào bạn,";

  const subject = "[TingVí] Chúc mừng! Tài khoản TingVí Pro của bạn đã được kích hoạt";

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 20px; color: #111827;">
    <div style="background: linear-gradient(135deg, #f59e0b, #ec4899); color: #ffffff; padding: 18px 20px; border-radius: 14px 14px 0 0;">
      <strong style="font-size: 19px;">Chào mừng đến với TingVí Pro!</strong>
      <div style="font-size: 12px; opacity: 0.95; margin-top: 3px;">Nhắc kịp hạn, ví luôn an toàn</div>
    </div>
    <div style="border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 20px; background: #ffffff;">
      <p style="margin: 0 0 12px;">${greeting}</p>
      <p style="margin: 0 0 16px; line-height: 1.55;">
        Cảm ơn bạn đã ủng hộ <strong>TingVí</strong>! Đơn thanh toán <strong>${escapeHtml(params.transferCode)}</strong> đã được xác nhận và toàn bộ đặc quyền <strong>${escapeHtml(params.planName)}</strong> đã sẵn sàng trên tài khoản của bạn.
      </p>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 14px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px;">
        <tr>
          <td style="padding: 9px 12px; color: #92400e;">Gói đã kích hoạt</td>
          <td style="padding: 9px 12px; text-align: right; font-weight: 800; color: #b45309;">${escapeHtml(params.planName)}</td>
        </tr>
        <tr>
          <td style="padding: 9px 12px; color: #92400e;">Hiệu lực đến</td>
          <td style="padding: 9px 12px; text-align: right; font-weight: 800; color: #059669;">${escapeHtml(params.expiresAtLabel)}</td>
        </tr>
      </table>

      <div style="margin: 0 0 18px; font-size: 13px; color: #374151; line-height: 1.6;">
        <strong>5 đặc quyền đã mở khóa cho bạn:</strong>
        <ul style="margin: 8px 0 0; padding-left: 18px;">
          <li>Không giới hạn Ví, khoản Trả góp &amp; Sổ nợ</li>
          <li>Đồng bộ Lịch điện thoại 1 chạm (iPhone &amp; Google Calendar)</li>
          <li>Xuất bảng chi tiêu Excel chuẩn tiếng Việt &amp; Thẻ ảnh Tổng kết VIP</li>
          <li>Nhân đôi Điểm Ting mỗi ngày + tặng +2 Khiên giữ chuỗi đầu mỗi tháng</li>
          <li>Huy hiệu Vương miện PRO &amp; Bộ phụ kiện Hoàng gia cho Bé Ví</li>
        </ul>
      </div>

      <a href="${escapeHtml(appUrl)}" style="display: inline-block; background: #10b981; color: #ffffff; text-decoration: none; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 14px;">
        Mở TingVí trải nghiệm Pro ngay
      </a>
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
    console.error("[email] Gửi email kích hoạt Pro cho người dùng thất bại:", err);
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Không thể gửi email xác nhận Pro.",
    };
  }
}
