import { formatVND } from "@/src/lib/billing-date";

export interface RecapCanvasData {
  monthLabel: string;
  displayName: string;
  totalSpentMyShare: number;
  paidCountInMonth: number;
  topExpense: { name: string; amount: number } | null;
  savedFromTrials: number;
  cancelledTrialsInMonthCount: number;
  onTimeCount: number;
  streak: {
    current: number;
    best: number;
  };
  badges: {
    unlocked: number;
    total: number;
  };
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

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  ctx.fillText(`${clipped}…`, x, y);
}

/**
 * Vẽ linh vật chiếc ví cười TingVí thuần Canvas 2D (không phụ thuộc CSS / html2canvas).
 */
function drawTingViMascotOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Tia sáng "ting" trên đầu
  ctx.strokeStyle = "#FACC15";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.lineTo(0, -72);
  ctx.stroke();

  ctx.strokeStyle = "#F472B6";
  ctx.beginPath();
  ctx.moveTo(-42, -76);
  ctx.lineTo(-30, -64);
  ctx.stroke();

  ctx.strokeStyle = "#6EE7B7";
  ctx.beginPath();
  ctx.moveTo(42, -76);
  ctx.lineTo(30, -64);
  ctx.stroke();

  // Chuông vàng nhỏ
  ctx.fillStyle = "#FACC15";
  ctx.strokeStyle = "#B45309";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -40, 22, Math.PI, 0);
  ctx.lineTo(22, -32);
  ctx.lineTo(-22, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Đế ví xanh đậm (tạo nổi 3D)
  drawRoundedRect(ctx, -64, -26, 128, 98, 30);
  ctx.fillStyle = "#047857";
  ctx.fill();

  // Thân ví xanh ngọc tươi
  drawRoundedRect(ctx, -68, -20, 132, 92, 28);
  ctx.fillStyle = "#10B981";
  ctx.fill();
  ctx.strokeStyle = "#065F46";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Quai cài hồng MoMo
  drawRoundedRect(ctx, 42, 10, 38, 32, 16);
  ctx.fillStyle = "#EC4899";
  ctx.fill();
  ctx.strokeStyle = "#9D174D";
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(60, 26, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#FEF08A";
  ctx.fill();

  // Đôi mắt cười híp ^ ^
  ctx.strokeStyle = "#0F172A";
  ctx.lineWidth = 6.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-24, 22, 10, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(16, 22, 10, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Má hồng
  ctx.fillStyle = "rgba(251, 113, 133, 0.78)";
  ctx.beginPath();
  ctx.ellipse(-38, 33, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(30, 33, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nụ cười rạng rỡ
  ctx.strokeStyle = "#0F172A";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-4, 32, 15, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

/**
 * Vẽ thẻ dọc tỷ lệ 9:16 (1080x1920) "TingVí Recap" bằng thuần HTML5 Canvas 2D API
 * và trả về Blob PNG sắc nét — hoạt động 100% trên Safari iPhone & Chrome Android.
 */
export async function renderRecapPngBlob(data: RecapCanvasData): Promise<Blob> {
  const W = 1080;
  const H = 1920;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ Canvas 2D.");
  }

  const fontStack =
    'Nunito, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // 1. Nền gradient đậm chất TingVí Wrapped
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#059669");
  bgGrad.addColorStop(0.45, "#0F766E");
  bgGrad.addColorStop(1, "#0F172A");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Vòng sáng màu trang trí
  const drawGlow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  drawGlow(180, 220, 420, "rgba(110, 231, 183, 0.32)");
  drawGlow(940, 560, 460, "rgba(236, 72, 153, 0.35)");
  drawGlow(200, 1550, 460, "rgba(251, 191, 36, 0.22)");

  // 2. Pill thương hiệu phía trên
  drawRoundedRect(ctx, W / 2 - 220, 86, 440, 68, 34);
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 32px ${fontStack}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`TINGVÍ RECAP • ${data.monthLabel.toUpperCase()}`, W / 2, 121);

  // 3. Linh vật TingVí giữa đầu thẻ
  drawTingViMascotOnCanvas(ctx, W / 2, 295, 1.35);

  // 4. Tiêu đề & tên người dùng
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 72px ${fontStack}`;
  ctx.fillText("Tổng kết ví tháng", W / 2, 472);

  ctx.fillStyle = "#FDE68A";
  ctx.font = `800 38px ${fontStack}`;
  drawTruncatedText(ctx, `Dành riêng cho ${data.displayName}`, W / 2, 536, 860);

  // Helper vẽ 1 thẻ chỉ số nổi khối 3D kiểu Duolingo
  const drawStatCard = (params: {
    y: number;
    h: number;
    accentColor: string;
    borderBottomColor: string;
    label: string;
    value: string;
    subtext: string;
    badgeText: string;
  }) => {
    const x = 76;
    const w = W - 152;

    // Viền đáy 3D
    drawRoundedRect(ctx, x, params.y + 10, w, params.h, 38);
    ctx.fillStyle = params.borderBottomColor;
    ctx.fill();

    // Thân thẻ sáng sắc nét
    drawRoundedRect(ctx, x, params.y, w, params.h, 38);
    ctx.fillStyle = "#FFFDF9";
    ctx.fill();
    ctx.strokeStyle = params.accentColor;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Nhãn badge màu góc trên trái
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `900 26px ${fontStack}`;
    const badgeW = Math.min(440, ctx.measureText(params.badgeText).width + 44);
    drawRoundedRect(ctx, x + 36, params.y + 30, badgeW, 48, 24);
    ctx.fillStyle = params.accentColor;
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(params.badgeText, x + 58, params.y + 55);

    // Nhãn mô tả
    ctx.fillStyle = "#475569";
    ctx.font = `800 30px ${fontStack}`;
    ctx.fillText(params.label, x + 38, params.y + 114);

    // Con số lớn nổi bật
    ctx.fillStyle = "#0F172A";
    ctx.font = `900 64px ${fontStack}`;
    drawTruncatedText(ctx, params.value, x + 38, params.y + 184, w - 76);

    // Dòng phụ
    ctx.fillStyle = "#64748B";
    ctx.font = `700 28px ${fontStack}`;
    drawTruncatedText(ctx, params.subtext, x + 38, params.y + 240, w - 76);
  };

  // Thẻ 1: Tổng chi thực tế trong tháng
  drawStatCard({
    y: 598,
    h: 274,
    accentColor: "#10B981",
    borderBottomColor: "#047857",
    badgeText: "01 · TỔNG CHI THỰC TẾ",
    label: `Phần của bạn đã đóng trong ${data.monthLabel}`,
    value: formatVND(data.totalSpentMyShare),
    subtext:
      data.paidCountInMonth > 0
        ? `Ghi nhận từ ${data.paidCountInMonth} khoản thanh toán thực tế`
        : "Chưa có lượt bấm 'Đã đóng' trong tháng này",
  });

  // Thẻ 2: Khoản tốn tiền nhất tháng
  drawStatCard({
    y: 902,
    h: 274,
    accentColor: "#EC4899",
    borderBottomColor: "#BE185D",
    badgeText: "02 · KHOẢN TỐN NHẤT",
    label: "Hạng mục chiếm tỷ trọng cao nhất tháng",
    value: data.topExpense ? data.topExpense.name : "Chưa có dữ liệu",
    subtext: data.topExpense
      ? `Phần của bạn: ${formatVND(data.topExpense.amount)}`
      : "Thêm khoản chi và đánh dấu Đã đóng để xem thống kê",
  });

  // Thẻ 3: Tiền cứu được từ hủy Trial (hoặc số kỳ đóng đúng hạn)
  const hasSavedTrials = data.savedFromTrials > 0;
  drawStatCard({
    y: 1206,
    h: 274,
    accentColor: "#F59E0B",
    borderBottomColor: "#B45309",
    badgeText: hasSavedTrials ? "03 · CHẶN TRIAL KỊP LÚC" : "03 · KỶ LUẬT ĐÚNG HẠN",
    label: hasSavedTrials
      ? "Tiền cứu được nhờ hủy gói dùng thử trước hạn"
      : "Tổng số kỳ thanh toán đúng hạn tích lũy",
    value: hasSavedTrials
      ? formatVND(data.savedFromTrials)
      : `${data.onTimeCount} kỳ đúng hạn`,
    subtext: hasSavedTrials
      ? `Đã chặn kịp ${data.cancelledTrialsInMonthCount} gói Dùng thử trong tháng`
      : "Không bỏ lỡ ngày đóng — giữ ví luôn chủ động!",
  });

  // Thẻ 4: Chuỗi lửa Streak & Huy hiệu
  drawStatCard({
    y: 1510,
    h: 254,
    accentColor: "#8B5CF6",
    borderBottomColor: "#5B21B6",
    badgeText: "04 · CHUỖI LỬA & HUY HIỆU",
    label: "Thành tích quản lý ví cá nhân của bạn",
    value: `${data.streak.current} kỳ liên tiếp`,
    subtext: `Kỷ lục: ${data.streak.best} kỳ • Đã mở ${data.badges.unlocked}/${data.badges.total} huy hiệu TingVí`,
  });

  // Chân thẻ thương hiệu TingVí
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.font = `900 34px ${fontStack}`;
  ctx.fillText("TingVí — Nhắc kịp hạn, ví luôn an toàn", W / 2, 1846);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );
  if (!blob) {
    throw new Error("Không thể xuất ảnh PNG từ Canvas.");
  }
  return blob;
}
