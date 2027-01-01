import { formatVND } from "@/src/lib/billing-date";
import type { MascotStageLevel } from "@/src/lib/mascot-evolution";
import type { WeeklyWrappedDTO } from "@/src/lib/weekly-wrapped";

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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

/**
 * Vẽ Bé Ví Chibi theo cấp tiến hóa (1..5) trực tiếp bằng Canvas vector sắc nét.
 */
function drawChibiMascotOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  stage: MascotStageLevel
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Hào quang cấp 5
  if (stage === 5) {
    ctx.beginPath();
    ctx.arc(0, 4, 96, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
    ctx.fill();
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Áo choàng cấp 3
  if (stage === 3) {
    ctx.beginPath();
    ctx.moveTo(-66, -10);
    ctx.lineTo(-92, 66);
    ctx.lineTo(92, 66);
    ctx.lineTo(66, -10);
    ctx.closePath();
    ctx.fillStyle = "#F43F5E";
    ctx.fill();
    ctx.strokeStyle = "#9F1239";
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Bóng chân
  ctx.beginPath();
  ctx.ellipse(0, 82, 58, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  ctx.fill();

  // Chân mũm mĩm
  ctx.fillStyle = "#10B981";
  ctx.strokeStyle = "#065F46";
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, -38, 46, 22, 28, 11);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 16, 46, 22, 28, 11);
  ctx.fill();
  ctx.stroke();

  // Thân ví Chibi xanh ngọc
  drawRoundedRect(ctx, -74, -46, 148, 104, 42);
  ctx.fillStyle = "#10B981";
  ctx.fill();
  ctx.strokeStyle = "#065F46";
  ctx.lineWidth = 7;
  ctx.stroke();

  // Ánh bóng trên đầu ví
  ctx.beginPath();
  ctx.ellipse(-20, -28, 28, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(167, 243, 208, 0.65)";
  ctx.fill();

  // Quai cài hồng dâu
  drawRoundedRect(ctx, 50, -12, 40, 34, 17);
  ctx.fillStyle = "#FB7185";
  ctx.fill();
  ctx.strokeStyle = "#9F1239";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(68, 5, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = "#FEF08A";
  ctx.fill();

  // Đôi mắt long lanh
  for (const ex of [-28, 22]) {
    ctx.beginPath();
    ctx.arc(ex, 0, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 3.5, -3.5, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
  }

  // Má hồng
  for (const bx of [-48, 42]) {
    ctx.beginPath();
    ctx.ellipse(bx, 15, 11, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(253, 164, 175, 0.92)";
    ctx.fill();
  }

  // Nụ cười tươi
  ctx.beginPath();
  ctx.arc(-3, 15, 14, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 6.5;
  ctx.lineCap = "round";
  ctx.stroke();

  // Phụ kiện theo cấp bậc
  if (stage === 1) {
    drawRoundedRect(ctx, -70, -38, 140, 14, 7);
    ctx.fillStyle = "#FB7185";
    ctx.fill();
    ctx.strokeStyle = "#9F1239";
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (stage === 2) {
    // Mũ nồi + kính tròn
    ctx.beginPath();
    ctx.ellipse(0, -48, 52, 22, -0.08, Math.PI, 0);
    ctx.fillStyle = "#0EA5E9";
    ctx.fill();
    ctx.strokeStyle = "#0369A1";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 5;
    for (const gx of [-28, 22]) {
      ctx.beginPath();
      ctx.arc(gx, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();
  } else if (stage === 4) {
    // Mũ phù thủy tím
    ctx.beginPath();
    ctx.moveTo(-42, -46);
    ctx.lineTo(0, -108);
    ctx.lineTo(42, -46);
    ctx.closePath();
    ctx.fillStyle = "#8B5CF6";
    ctx.fill();
    ctx.strokeStyle = "#4C1D95";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -46, 66, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#7C3AED";
    ctx.fill();
    ctx.stroke();
  } else if (stage === 5) {
    // Vương miện vàng
    ctx.beginPath();
    ctx.moveTo(-42, -45);
    ctx.lineTo(-48, -92);
    ctx.lineTo(-18, -72);
    ctx.lineTo(0, -104);
    ctx.lineTo(18, -72);
    ctx.lineTo(48, -92);
    ctx.lineTo(42, -45);
    ctx.closePath();
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Tạo ảnh PNG chuẩn Story 9:16 (1080×1920) từ dữ liệu Bản tin tuần.
 * Khi `hideAmounts = true`: ẩn hoàn toàn số tiền VNĐ thật, chỉ hiện %, số lần, Streak & cấp Bé Ví.
 */
export async function generateWeeklyStoryPngBlob(
  data: WeeklyWrappedDTO,
  options: { hideAmounts: boolean }
): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ tạo ảnh Story.");
  }

  // 1. Nền gradient hiện đại chuẩn TingVí
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0F766E");
  bg.addColorStop(0.45, "#059669");
  bg.addColorStop(1, "#F59E0B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Vòng bokeh mềm trang trí
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.beginPath();
  ctx.arc(160, 260, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(960, 1520, 270, 0, Math.PI * 2);
  ctx.fill();

  const fontBase = "'Nunito', 'Plus Jakarta Sans', -apple-system, sans-serif";

  // 2. Nhãn đầu trang
  drawRoundedRect(ctx, 290, 96, 500, 68, 34);
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 30px ${fontBase}`;
  ctx.textAlign = "center";
  ctx.fillText(`TINGVÍ · BẢN TIN TUẦN ${data.weekRangeLabel}`, W / 2, 141);

  // 3. Khung tròn Bé Ví Chibi tiến hóa
  ctx.beginPath();
  ctx.arc(W / 2, 410, 185, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFDF9";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.stroke();

  drawChibiMascotOnCanvas(ctx, W / 2, 424, 1.45, data.discipline.mascotStage);

  // Danh hiệu Cấp bậc Bé Ví
  drawRoundedRect(ctx, 240, 622, 600, 66, 33);
  ctx.fillStyle = "#FEF3C7";
  ctx.fill();
  ctx.fillStyle = "#92400E";
  ctx.font = `900 32px ${fontBase}`;
  ctx.fillText(
    `${data.discipline.mascotBadgeEmoji} Cấp ${data.discipline.mascotStage} · ${data.discipline.mascotTitle}`,
    W / 2,
    666
  );

  // Câu thoại dí dỏm 1 dòng
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 36px ${fontBase}`;
  const quoteLines = wrapLines(ctx, `“${data.discipline.wittyQuote}”`, 900, 2);
  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 756 + idx * 48);
  });

  // 4. 3 THẺ CHỈ SỐ NỔI BẬT
  const trendTitle =
    data.percentChangeVsLastWeek === null
      ? "Tuần mới bắt đầu!"
      : data.percentChangeVsLastWeek <= 0
        ? `Giảm ${Math.abs(data.percentChangeVsLastWeek)}% so với tuần trước`
        : `Tăng +${data.percentChangeVsLastWeek}% so với tuần trước`;

  const trendSub = options.hideAmounts
    ? `${data.txCountThisWeek} khoản đã ghi chép tuần này`
    : `Tổng chi ${formatVND(data.totalSpent)} · Thu ${formatVND(data.totalIncome)}`;

  const leakTitle = data.silentLeak
    ? `${data.silentLeak.emoji} ${data.silentLeak.label}`
    : "Chưa phát hiện rò rỉ tiền lẻ";
  const leakSub = data.silentLeak
    ? options.hideAmounts
      ? data.silentLeak.privateSummaryText
      : data.silentLeak.summaryText
    : "Ví tuần này đang kiểm soát rất gọn gàng!";

  const peakLine = data.peakDay
    ? options.hideAmounts
      ? data.peakDay.privateSummaryText
      : data.peakDay.summaryText
    : `Giữ vững ${data.discipline.safeDaysCount}/7 ngày an toàn`;

  const cards = [
    {
      badge: "📊 NHỊP CHI TIÊU TUẦN",
      title: trendTitle,
      sub: trendSub,
      accent: "#10B981",
    },
    {
      badge: "🧋 KẺ HÚT MÁU ÂM THẦM",
      title: leakTitle,
      sub: leakSub,
      accent: "#F43F5E",
    },
    {
      badge: "🔥 ĐIỂM SÁNG KỶ LUẬT",
      title: `Chuỗi ${data.discipline.streakCount} ngày · ${data.discipline.safeDaysCount}/7 ngày an toàn`,
      sub: peakLine,
      accent: "#F59E0B",
    },
  ];

  let y = 890;
  for (const card of cards) {
    drawRoundedRect(ctx, 76, y, W - 152, 236, 40);
    ctx.fillStyle = "rgba(255, 253, 249, 0.96)";
    ctx.fill();

    // Viền nhấn bên trái
    drawRoundedRect(ctx, 106, y + 34, 14, 168, 7);
    ctx.fillStyle = card.accent;
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = card.accent;
    ctx.font = `900 26px ${fontBase}`;
    ctx.fillText(card.badge, 148, y + 66);

    ctx.fillStyle = "#0F172A";
    ctx.font = `900 40px ${fontBase}`;
    const titleLines = wrapLines(ctx, card.title, W - 260, 1);
    ctx.fillText(titleLines[0] || card.title, 148, y + 128);

    ctx.fillStyle = "#475569";
    ctx.font = `700 30px ${fontBase}`;
    const subLines = wrapLines(ctx, card.sub, W - 260, 2);
    subLines.forEach((l, i) => {
      ctx.fillText(l, 148, y + 178 + i * 38);
    });

    y += 268;
  }

  // 5. Chân trang thương hiệu TingVí + Mã mời
  drawRoundedRect(ctx, 76, 1730, W - 152, 118, 34);
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 34px ${fontBase}`;
  ctx.fillText(
    data.referralCode
      ? `TingVí · Mã mời: ${data.referralCode}`
      : "TingVí — Quản lý tiền nhàn tênh",
    W / 2,
    1784
  );
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.font = `700 24px ${fontBase}`;
  ctx.fillText("Ghi 3 giây · Vòng quay quà thật · Nuôi Bé Ví tiến hóa", W / 2, 1824);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Không xuất được file ảnh PNG."));
      },
      "image/png",
      0.96
    );
  });
}
