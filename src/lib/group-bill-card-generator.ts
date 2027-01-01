import { buildVietQRUrl, formatVND } from "@/src/lib/billing-date";
import { getBankShortName } from "@/src/lib/presets";

export interface GroupBillTransferLine {
  fromName: string;
  fromIsGuest?: boolean;
  toName: string;
  toIsGuest?: boolean;
  amount: number;
}

export interface GroupBillQrRecipient {
  name: string;
  bankBin?: string | null;
  bankAccountNo?: string | null;
  bankAccountName?: string | null;
  suggestedAmount?: number;
}

export interface GroupBillCardPayload {
  groupName: string;
  subtitle?: string;
  dateLabel: string;
  totalAmount: number;
  lines: GroupBillTransferLine[];
  qrRecipient?: GroupBillQrRecipient | null;
}

function sanitizeMemo(raw: string): string {
  const ascii = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `TingVi ${ascii || "Nhom"}`.slice(0, 45);
}

/**
 * Tạo tin nhắn văn bản chốt bill gọn gàng để dán thẳng vào nhóm Zalo trong 1 giây.
 */
export function buildGroupBillShareText(payload: GroupBillCardPayload): string {
  const rows: string[] = [
    `🧾 CHỐT BILL: ${payload.groupName}${payload.subtitle ? ` — ${payload.subtitle}` : ""}`,
    `📅 Ngày: ${payload.dateLabel} · Tổng chi: ${formatVND(payload.totalAmount)}`,
    "",
  ];

  if (payload.lines.length === 0) {
    rows.push("✅ Cả nhóm đã sòng phẳng, không còn khoản cần chuyển!");
  } else {
    rows.push("💸 Chi tiết cần chuyển:");
    for (const line of payload.lines) {
      rows.push(
        `• ${line.fromName} → ${line.toName}: ${formatVND(line.amount)}`
      );
    }
  }

  const qr = payload.qrRecipient;
  if (qr && qr.bankBin && qr.bankAccountNo) {
    const bankShort = getBankShortName(qr.bankBin) || qr.bankBin;
    rows.push("");
    rows.push(
      `🏦 Nhận tiền (${qr.name}): ${bankShort} · ${qr.bankAccountNo}${qr.bankAccountName ? ` · ${qr.bankAccountName}` : ""}`
    );
    rows.push(`📝 Nội dung CK: ${sanitizeMemo(payload.groupName)}`);
  }

  rows.push("");
  rows.push("— Chốt gọn bằng TingVí");
  return rows.join("\n");
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

async function loadImageWithTimeout(
  url: string,
  timeoutMs = 4500
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let done = false;
    const finish = (res: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve(res);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
  });
}

/**
 * Vẽ ảnh tổng kết Chia bill (1080 × 1350px) sắc nét kèm mã VietQR gửi thẳng vào Zalo.
 */
export async function renderGroupBillCardPngBlob(
  payload: GroupBillCardPayload
): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt chưa hỗ trợ vẽ ảnh.");

  const fontStack =
    '"Nunito", "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';

  // 1. Nền sáng sang kiểu thẻ ngân hàng hiện đại
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#ECFDF5");
  bgGrad.addColorStop(0.45, "#FFFFFF");
  bgGrad.addColorStop(1, "#FEF3C7");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Khung thẻ chính bo tròn
  const pad = 48;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 42);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#D1FAE5";
  ctx.stroke();

  // 3. Header xanh ngọc hiện đại
  const headerH = 250;
  ctx.save();
  drawRoundedRect(ctx, pad, pad, W - pad * 2, headerH, 42);
  ctx.clip();
  const hGrad = ctx.createLinearGradient(pad, pad, W - pad, pad + headerH);
  hGrad.addColorStop(0, "#059669");
  hGrad.addColorStop(1, "#10B981");
  ctx.fillStyle = hGrad;
  ctx.fillRect(pad, pad, W - pad * 2, headerH);
  ctx.restore();

  // Pill thương hiệu TingVí
  drawRoundedRect(ctx, pad + 42, pad + 34, 210, 44, 22);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText("TingVí · Chốt Bill", pad + 64, pad + 63);

  // Ngày chốt góc phải
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillText(payload.dateLabel, W - pad - 42, pad + 63);
  ctx.textAlign = "left";

  // Tên nhóm + tổng chi
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 44px ${fontStack}`;
  const titleText = truncateText(ctx, payload.groupName, W - pad * 2 - 84);
  ctx.fillText(titleText, pad + 42, pad + 142);

  ctx.fillStyle = "rgba(236, 253, 245, 0.95)";
  ctx.font = `700 26px ${fontStack}`;
  const sub = payload.subtitle
    ? `${payload.subtitle} · Tổng chi: ${formatVND(payload.totalAmount)}`
    : `Tổng chi nhóm: ${formatVND(payload.totalAmount)}`;
  ctx.fillText(truncateText(ctx, sub, W - pad * 2 - 84), pad + 42, pad + 195);

  // 4. Danh sách cần chuyển tiền (Ai -> Ai: XXXđ)
  let cursorY = pad + headerH + 46;
  ctx.fillStyle = "#0F172A";
  ctx.font = `900 28px ${fontStack}`;
  ctx.fillText("Ai cần chuyển cho ai", pad + 42, cursorY);
  cursorY += 28;

  const visibleLines = payload.lines.slice(0, 7);
  const extraCount = Math.max(0, payload.lines.length - visibleLines.length);

  if (visibleLines.length === 0) {
    drawRoundedRect(ctx, pad + 42, cursorY, W - pad * 2 - 84, 110, 24);
    ctx.fillStyle = "#ECFDF5";
    ctx.fill();
    ctx.fillStyle = "#047857";
    ctx.font = `800 28px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "🎉 Cả nhóm đã sòng phẳng, không còn khoản nợ nào!",
      W / 2,
      cursorY + 66
    );
    ctx.textAlign = "left";
    cursorY += 130;
  } else {
    const rowH = visibleLines.length >= 6 ? 68 : 78;
    for (const line of visibleLines) {
      drawRoundedRect(ctx, pad + 42, cursorY, W - pad * 2 - 84, rowH, 20);
      ctx.fillStyle = "#F8FAFC";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#E2E8F0";
      ctx.stroke();

      const fromLabel = line.fromIsGuest
        ? `${line.fromName} (Khách)`
        : line.fromName;
      const toLabel = line.toIsGuest ? `${line.toName} (Khách)` : line.toName;
      const leftText = `${fromLabel}  →  ${toLabel}`;

      ctx.fillStyle = "#0F172A";
      ctx.font = `800 26px ${fontStack}`;
      ctx.fillText(
        truncateText(ctx, leftText, W - pad * 2 - 360),
        pad + 68,
        cursorY + rowH / 2 + 9
      );

      ctx.textAlign = "right";
      ctx.fillStyle = "#059669";
      ctx.font = `900 30px ${fontStack}`;
      ctx.fillText(
        formatVND(line.amount),
        W - pad - 68,
        cursorY + rowH / 2 + 10
      );
      ctx.textAlign = "left";

      cursorY += rowH + 14;
    }

    if (extraCount > 0) {
      ctx.fillStyle = "#64748B";
      ctx.font = `700 22px ${fontStack}`;
      ctx.fillText(`+ và ${extraCount} khoản khác trong nhóm`, pad + 48, cursorY + 20);
      cursorY += 36;
    }
  }

  // 5. Khối VietQR ở dưới cùng (luôn nằm gọn gàng ở đáy thẻ)
  const qrBoxH = 310;
  const qrBoxY = H - pad - qrBoxH - 76;
  drawRoundedRect(ctx, pad + 42, qrBoxY, W - pad * 2 - 84, qrBoxH, 28);
  ctx.fillStyle = "#FFFBEB";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#FDE68A";
  ctx.stroke();

  const qr = payload.qrRecipient;
  const hasBank = Boolean(qr && qr.bankBin && qr.bankAccountNo);

  if (hasBank && qr) {
    const bankShort = getBankShortName(qr.bankBin) || qr.bankBin!;
    const memo = sanitizeMemo(payload.groupName);
    const qrUrl = buildVietQRUrl({
      bankBin: qr.bankBin!,
      bankAccountNo: qr.bankAccountNo!,
      bankAccountName: qr.bankAccountName || qr.name,
      amount: qr.suggestedAmount && qr.suggestedAmount > 0 ? qr.suggestedAmount : 0,
      note: memo,
    });

    const qrImg = await loadImageWithTimeout(qrUrl);

    // Bên trái: Thông tin chuyển khoản rõ nét
    const textX = pad + 72;
    const textMaxW = qrImg ? 520 : W - pad * 2 - 144;
    ctx.fillStyle = "#B45309";
    ctx.font = `800 22px ${fontStack}`;
    ctx.fillText("QUÉT MÃ VIETQR CHUYỂN NHANH", textX, qrBoxY + 56);

    ctx.fillStyle = "#0F172A";
    ctx.font = `900 32px ${fontStack}`;
    ctx.fillText(truncateText(ctx, qr.name, textMaxW), textX, qrBoxY + 106);

    ctx.fillStyle = "#334155";
    ctx.font = `800 26px ${fontStack}`;
    ctx.fillText(
      truncateText(ctx, `${bankShort} · ${qr.bankAccountNo}`, textMaxW),
      textX,
      qrBoxY + 154
    );

    if (qr.bankAccountName) {
      ctx.fillStyle = "#475569";
      ctx.font = `700 23px ${fontStack}`;
      ctx.fillText(
        truncateText(ctx, qr.bankAccountName.toUpperCase(), textMaxW),
        textX,
        qrBoxY + 194
      );
    }

    ctx.fillStyle = "#047857";
    ctx.font = `800 22px ${fontStack}`;
    ctx.fillText(
      truncateText(ctx, `Nội dung: ${memo}`, textMaxW),
      textX,
      qrBoxY + 244
    );

    // Bên phải: Mã VietQR sắc nét trên nền trắng
    if (qrImg) {
      const qrSize = 248;
      const qrX = W - pad - 72 - qrSize;
      const qrY = qrBoxY + (qrBoxH - qrSize) / 2;
      drawRoundedRect(ctx, qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 22);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#E2E8F0";
      ctx.stroke();
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    }
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = "#92400E";
    ctx.font = `900 28px ${fontStack}`;
    ctx.fillText(
      qr
        ? `Chuyển tiền cho ${qr.name}`
        : "Chốt bill minh bạch cùng TingVí",
      W / 2,
      qrBoxY + 128
    );
    ctx.fillStyle = "#78716C";
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText(
      "Cài STK trong mục Cài đặt để tự gắn mã VietQR vào ảnh này nhé!",
      W / 2,
      qrBoxY + 178
    );
    ctx.textAlign = "left";
  }

  // 6. Chân trang tinh tế
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText(
    "Chia bill nhóm không cần bấm máy tính · tingvi.app",
    W / 2,
    H - pad - 28
  );
  ctx.textAlign = "left";

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Không thể xuất ảnh PNG."));
    }, "image/png");
  });
}
