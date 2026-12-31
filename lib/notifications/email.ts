import { Resend } from "resend";
import type { ItemType } from "@/types/database";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export interface ReminderEmailParams {
  to: string;
  fullName?: string | null;
  itemName: string;
  itemType: ItemType;
  amount: number;
  myShare: number;
  splitCount: number;
  dueDate: string;
  daysLeft: number;
  paymentSource?: string | null;
  cancelUrl?: string | null;
  appUrl: string;
}

export async function sendReminderEmail(
  params: ReminderEmailParams
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, message: "Chưa cấu hình RESEND_API_KEY." };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "BillRadar <onboarding@resend.dev>";

  const resend = new Resend(apiKey);
  const dueText = formatDisplayDate(params.dueDate);
  const isTrial = params.itemType === "trial";

  const urgencyLabel =
    params.daysLeft === 0
      ? "HÔM NAY"
      : params.daysLeft === 1
        ? "NGÀY MAI"
        : `Còn ${params.daysLeft} ngày`;

  const subject = isTrial
    ? `[BillRadar] ${urgencyLabel}: Gói dùng thử "${params.itemName}" sắp hết hạn!`
    : `[BillRadar] ${urgencyLabel}: Đến hạn đóng "${params.itemName}" (${formatVND(params.myShare)})`;

  const greeting = params.fullName
    ? `Chào ${escapeHtml(params.fullName)},`
    : "Chào bạn,";

  const safeName = escapeHtml(params.itemName);
  const safeSource = params.paymentSource
    ? escapeHtml(params.paymentSource)
    : "Chưa cập nhật";
  const safeAppUrl = escapeHtml(params.appUrl);
  const safeCancelUrl = params.cancelUrl ? escapeHtml(params.cancelUrl) : null;

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; color: #111827;">
    <div style="background: #059669; color: #ffffff; padding: 16px 20px; border-radius: 12px 12px 0 0;">
      <strong style="font-size: 18px;">BillRadar</strong>
      <div style="font-size: 12px; opacity: 0.9; margin-top: 2px;">Nhắc hạn thanh toán &amp; chống trừ tiền oan</div>
    </div>
    <div style="border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 20px; background: #ffffff;">
      <p style="margin: 0 0 12px;">${greeting}</p>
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
        <a href="${safeAppUrl}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Mở BillRadar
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
    const { data, error } = await resend.emails.send({
      from,
      to: params.to,
      subject,
      html,
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return { ok: true, id: data?.id };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gửi email thất bại.",
    };
  }
}
