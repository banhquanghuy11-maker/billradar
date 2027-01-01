import { formatVND } from "@/src/lib/billing-date";

export interface QrCardRenderInput {
  qrUrl: string;
  planName: string;
  amount: number;
  transferCode: string;
  bankName: string;
  accountNo: string;
  accountName: string;
}

const CARD_W = 900;
const CARD_H = 1280;
const FONT_FAMILY =
  '"Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function loadImageWithCors(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 9000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

/**
 * Vẽ tấm ảnh thẻ chuyển khoản VietQR sắc nét (900×1280) bằng HTML5 Canvas 2D thuần
 * để người dùng bấm "Lưu ảnh QR về máy" rồi mở ứng dụng ngân hàng quét ngay.
 */
export async function renderProQrCardPngBlob(
  input: QrCardRenderInput
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("Không thể tạo ảnh trên máy chủ.");
  }

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Dùng font dự phòng
    }
  }

  const qrImg = await loadImageWithCors(input.qrUrl);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ tạo ảnh.");
  }

  // 1. Nền kem vàng ánh ngọc VIP
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#FFFBF5");
  bg.addColorStop(0.5, "#FEF3C7");
  bg.addColorStop(1, "#E8FBF3");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 2. Đầu thẻ
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0F172A";
  ctx.font = `900 48px ${FONT_FAMILY}`;
  ctx.fillText("TingVí Pro 👑", CARD_W / 2, 74);

  ctx.fillStyle = "#92400E";
  ctx.font = `800 28px ${FONT_FAMILY}`;
  ctx.fillText(`Thanh toán ${input.planName} qua VietQR`, CARD_W / 2, 126);

  // 3. Khung trắng sạch chứa ảnh mã QR
  const qrBoxX = 110;
  const qrBoxY = 172;
  const qrBoxW = CARD_W - qrBoxX * 2;
  const qrBoxH = 650;

  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#FCD34D";
  ctx.lineWidth = 6;
  drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, 42);
  ctx.fill();
  ctx.stroke();

  if (qrImg) {
    const pad = 28;
    const availW = qrBoxW - pad * 2;
    const availH = qrBoxH - pad * 2;
    const ratio = Math.min(availW / qrImg.naturalWidth, availH / qrImg.naturalHeight);
    const drawW = qrImg.naturalWidth * ratio;
    const drawH = qrImg.naturalHeight * ratio;
    const dx = qrBoxX + (qrBoxW - drawW) / 2;
    const dy = qrBoxY + (qrBoxH - drawH) / 2;
    ctx.drawImage(qrImg, dx, dy, drawW, drawH);
  } else {
    ctx.fillStyle = "#64748B";
    ctx.font = `800 28px ${FONT_FAMILY}`;
    ctx.fillText(
      "Chuyển khoản theo đúng thông tin bên dưới",
      CARD_W / 2,
      qrBoxY + qrBoxH / 2
    );
  }

  // 4. Khối thông tin chuyển khoản 3 dòng rõ nét
  const infoX = 76;
  const infoY = 856;
  const infoW = CARD_W - infoX * 2;
  const infoH = 326;

  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#EAE4DA";
  ctx.lineWidth = 4;
  drawRoundRect(ctx, infoX, infoY, infoW, infoH, 36);
  ctx.fill();
  ctx.stroke();

  const drawRow = (
    y: number,
    label: string,
    value: string,
    valueColor: string,
    highlightBg?: string
  ) => {
    if (highlightBg) {
      ctx.fillStyle = highlightBg;
      drawRoundRect(ctx, infoX + 24, y - 34, infoW - 48, 72, 22);
      ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = `800 26px ${FONT_FAMILY}`;
    ctx.fillText(label, infoX + 46, y);

    ctx.textAlign = "right";
    ctx.fillStyle = valueColor;
    ctx.font = `900 32px ${FONT_FAMILY}`;
    ctx.fillText(value, infoX + infoW - 46, y);
  };

  drawRow(infoY + 64, "Số tiền", formatVND(input.amount), "#059669");
  drawRow(
    infoY + 156,
    "Nội dung CK",
    input.transferCode,
    "#BE123C",
    "#FFE4EC"
  );
  drawRow(
    infoY + 242,
    input.bankName,
    input.accountNo,
    "#0F172A"
  );

  ctx.textAlign = "center";
  ctx.fillStyle = "#475569";
  ctx.font = `800 24px ${FONT_FAMILY}`;
  ctx.fillText(`Chủ TK: ${input.accountName}`, CARD_W / 2, infoY + 294);

  // 5. Chân thẻ
  ctx.fillStyle = "#64748B";
  ctx.font = `700 22px ${FONT_FAMILY}`;
  ctx.fillText(
    "Mở ứng dụng ngân hàng → Quét mã từ thư viện ảnh",
    CARD_W / 2,
    1228
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Không thể lưu ảnh QR."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      0.96
    );
  });
}
