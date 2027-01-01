import { formatVND } from "@/src/lib/billing-date";
import type { MascotEquipped } from "@/src/lib/mascot-items";

export type StoryThemeKey =
  | "cream"
  | "pink"
  | "mint"
  | "royal_gold"
  | "pastel_night";

export interface StoryThemeDef {
  key: StoryThemeKey;
  label: string;
  proOnly?: boolean;
  isDark?: boolean;
  swatchClass: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  pillBg: string;
  pillText: string;
  accentColor: string;
  secondaryAccent: string;
  titleColor: string;
  mutedColor: string;
  bubbleBg: string;
  bubbleBorder: string;
  sparkleColors: [string, string, string];
}

export const STORY_THEMES: Record<StoryThemeKey, StoryThemeDef> = {
  cream: {
    key: "cream",
    label: "Kem sữa",
    swatchClass: "bg-gradient-to-br from-[#FFFBF5] via-[#FEF3C7] to-[#D1FAE5]",
    bgTop: "#FFFBF5",
    bgMid: "#FEF5DE",
    bgBottom: "#E8FBF3",
    cardBg: "#FFFFFF",
    cardBorder: "#EDE3D2",
    pillBg: "#FEF3C7",
    pillText: "#92400E",
    accentColor: "#10B981",
    secondaryAccent: "#FB7185",
    titleColor: "#1E293B",
    mutedColor: "#64748B",
    bubbleBg: "#FFF8EB",
    bubbleBorder: "#FCD34D",
    sparkleColors: ["#FBBF24", "#FB7185", "#34D399"],
  },
  pink: {
    key: "pink",
    label: "Hồng dâu",
    swatchClass: "bg-gradient-to-br from-[#FFF1F2] via-[#FFE4EC] to-[#FCE7F3]",
    bgTop: "#FFF5F7",
    bgMid: "#FFE4EC",
    bgBottom: "#FCE7F3",
    cardBg: "#FFFFFF",
    cardBorder: "#FBCFE8",
    pillBg: "#FFE4EC",
    pillText: "#9F1239",
    accentColor: "#F43F5E",
    secondaryAccent: "#10B981",
    titleColor: "#27182B",
    mutedColor: "#7A556E",
    bubbleBg: "#FFF5F8",
    bubbleBorder: "#FDA4AF",
    sparkleColors: ["#FB7185", "#FBBF24", "#C084FC"],
  },
  mint: {
    key: "mint",
    label: "Xanh ngọc",
    swatchClass: "bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#E0F2FE]",
    bgTop: "#F0FDF9",
    bgMid: "#DCFCE7",
    bgBottom: "#E0F2FE",
    cardBg: "#FFFFFF",
    cardBorder: "#A7F3D0",
    pillBg: "#D1FAE5",
    pillText: "#065F46",
    accentColor: "#059669",
    secondaryAccent: "#0284C7",
    titleColor: "#0F2922",
    mutedColor: "#4B6B62",
    bubbleBg: "#F0FDFA",
    bubbleBorder: "#6EE7B7",
    sparkleColors: ["#10B981", "#38BDF8", "#FBBF24"],
  },
  royal_gold: {
    key: "royal_gold",
    label: "Vàng Hoàng Gia ✨",
    proOnly: true,
    swatchClass: "bg-gradient-to-br from-[#FEF3C7] via-[#FDE68A] to-[#FBBF24]",
    bgTop: "#FFFBEB",
    bgMid: "#FEF3C7",
    bgBottom: "#FDE68A",
    cardBg: "#FFFFFF",
    cardBorder: "#F59E0B",
    pillBg: "#F59E0B",
    pillText: "#FFFFFF",
    accentColor: "#D97706",
    secondaryAccent: "#10B981",
    titleColor: "#451A03",
    mutedColor: "#92400E",
    bubbleBg: "#FFFBEB",
    bubbleBorder: "#F59E0B",
    sparkleColors: ["#F59E0B", "#FB7185", "#10B981"],
  },
  pastel_night: {
    key: "pastel_night",
    label: "Đêm Sao Pastel 🌌",
    proOnly: true,
    isDark: true,
    swatchClass: "bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#4C1D95]",
    bgTop: "#17153B",
    bgMid: "#2E236C",
    bgBottom: "#433D8B",
    cardBg: "rgba(255, 255, 255, 0.94)",
    cardBorder: "#C4B5FD",
    pillBg: "#FDE047",
    pillText: "#1E1B4B",
    accentColor: "#FDE047",
    secondaryAccent: "#F472B6",
    titleColor: "#1E1B4B",
    mutedColor: "#64748B",
    bubbleBg: "#F5F3FF",
    bubbleBorder: "#A78BFA",
    sparkleColors: ["#FDE047", "#F9A8D4", "#7DD3FC"],
  },
};

export const STORY_THEME_LIST: StoryThemeDef[] = [
  STORY_THEMES.cream,
  STORY_THEMES.pink,
  STORY_THEMES.mint,
  STORY_THEMES.royal_gold,
  STORY_THEMES.pastel_night,
];

export interface StoryShareData {
  monthKey: string;
  monthLabel: string;
  displayName: string;
  streakCount: number;
  totalExpense: number;
  topCategory: {
    category: string;
    label: string;
    emoji: string;
    amount: number;
    percentage: number;
  } | null;
  installmentRemainingTotal: number;
  activeInstallmentCount: number;
  equipped: MascotEquipped;
  hideAmounts: boolean;
  commentText?: string;
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;
const FONT_FAMILY =
  '"Nunito", "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

function drawRoundRect(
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
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string
) {
  const innerR = outerR * 0.34;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 4) * i - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHeartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  size: number
) {
  const s = size;
  ctx.beginPath();
  ctx.moveTo(cx, topY + s * 1.12);
  ctx.bezierCurveTo(
    cx - s * 1.1,
    topY + s * 0.52,
    cx - s * 1.05,
    topY - s * 0.15,
    cx - s * 0.45,
    topY - s * 0.15
  );
  ctx.bezierCurveTo(
    cx - s * 0.15,
    topY - s * 0.15,
    cx,
    topY + s * 0.05,
    cx,
    topY + s * 0.18
  );
  ctx.bezierCurveTo(
    cx,
    topY + s * 0.05,
    cx + s * 0.15,
    topY - s * 0.15,
    cx + s * 0.45,
    topY - s * 0.15
  );
  ctx.bezierCurveTo(
    cx + s * 1.05,
    topY - s * 0.15,
    cx + s * 1.1,
    topY + s * 0.52,
    cx,
    topY + s * 1.12
  );
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(" ");
        current = rest;
        break;
      }
    }
  }
  lines.push(current);

  // Cắt gọn dòng cuối nếu quá dài
  const lastIdx = lines.length - 1;
  while (
    lines[lastIdx].length > 3 &&
    ctx.measureText(lines[lastIdx]).width > maxWidth
  ) {
    lines[lastIdx] = `${lines[lastIdx].slice(0, -2)}…`;
  }
  return lines.slice(0, maxLines);
}

/**
 * Vẽ Bé Ví Chibi (tỷ lệ gốc 128×128) kèm đầy đủ 13 mẫu Mũ / Kính / Phụ kiện
 * bằng HTML5 Canvas 2D thuần để xuất ảnh siêu nét trên mọi trình duyệt (kể cả Safari iOS).
 */
function drawChibiMascotOnCanvas(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  size: number,
  equipped: MascotEquipped
) {
  const scale = size / 128;
  ctx.save();
  ctx.translate(centerX - size / 2, centerY - size / 2);
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const hasCustomHat = Boolean(equipped.hat);

  // ---------- 1. Phụ kiện phía sau (Cánh thiên thần) ----------
  if (equipped.accessory === "acc_wings") {
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#7DD3FC";
    ctx.lineWidth = 3.2;

    // Cánh trái
    ctx.beginPath();
    ctx.moveTo(27, 65);
    ctx.bezierCurveTo(11, 54, 4, 62, 9, 72);
    ctx.bezierCurveTo(4, 76, 8, 85, 19, 83);
    ctx.bezierCurveTo(17, 89, 24, 91, 30, 85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cánh phải
    ctx.beginPath();
    ctx.moveTo(95, 65);
    ctx.bezierCurveTo(111, 54, 118, 62, 113, 72);
    ctx.bezierCurveTo(118, 76, 114, 85, 103, 83);
    ctx.bezierCurveTo(105, 89, 98, 91, 92, 85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ---------- 2. Chuông vàng mặc định (nếu không đội mũ riêng) ----------
  if (!hasCustomHat) {
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(36, 23);
    ctx.lineTo(28, 17);
    ctx.moveTo(88, 23);
    ctx.lineTo(96, 17);
    ctx.moveTo(62, 8);
    ctx.lineTo(62, 14);
    ctx.stroke();

    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(62, 19.5, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FDE047";
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(62, 36, 13, Math.PI, 0, false);
    ctx.lineTo(75, 40);
    ctx.lineTo(49, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#F59E0B";
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 2.6;
    drawRoundRect(ctx, 45.5, 37.5, 33, 6, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Ngôi sao hồng dâu lấp lánh bên trái
  drawFourPointStar(ctx, 21, 46, 8, "#FB7185");

  // ---------- 3. Bóng mềm dưới chân ----------
  ctx.fillStyle = "rgba(30, 41, 59, 0.11)";
  ctx.beginPath();
  ctx.ellipse(62, 117, 34, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---------- 4. Đôi chân ngắn mũm mĩm ----------
  ctx.fillStyle = "#10B981";
  ctx.strokeStyle = "#065F46";
  ctx.lineWidth = 3.4;
  drawRoundRect(ctx, 42, 96, 12, 15, 6);
  ctx.fill();
  ctx.stroke();
  drawRoundRect(ctx, 70, 96, 12, 15, 6);
  ctx.fill();
  ctx.stroke();

  // ---------- 5. Tay trái vẫy chào ----------
  ctx.strokeStyle = "#065F46";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(24, 72);
  ctx.bezierCurveTo(12, 68, 11, 56, 20, 53);
  ctx.stroke();

  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(24, 72);
  ctx.bezierCurveTo(12, 68, 11, 56, 20, 53);
  ctx.stroke();

  // ---------- 6. Thân ví xanh ngọc mũm mĩm ----------
  ctx.fillStyle = "#047857";
  drawRoundRect(ctx, 25, 43, 74, 58, 25);
  ctx.fill();

  ctx.fillStyle = "#10B981";
  ctx.strokeStyle = "#065F46";
  ctx.lineWidth = 3.8;
  drawRoundRect(ctx, 22, 46, 78, 55, 24);
  ctx.fill();
  ctx.stroke();

  // Ánh sáng trên trán ví
  ctx.fillStyle = "rgba(167, 243, 208, 0.72)";
  ctx.beginPath();
  ctx.ellipse(48, 55, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---------- 7. Quai cài hồng dâu ----------
  ctx.fillStyle = "#FB7185";
  ctx.strokeStyle = "#9F1239";
  ctx.lineWidth = 3.4;
  drawRoundRect(ctx, 85, 64, 23, 19, 9.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FEF08A";
  ctx.strokeStyle = "#CA8A04";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(95, 73.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ---------- 8. Đôi mắt Chibi long lanh 2 điểm sáng ----------
  for (const eyeX of [46, 72]) {
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.arc(eyeX, 70, 5.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(eyeX + 2, 68, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(eyeX - 1.8, 71.8, 1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hai má ửng hồng
  ctx.fillStyle = "rgba(253, 164, 175, 0.92)";
  ctx.beginPath();
  ctx.ellipse(36.5, 78, 5.8, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(81.5, 78, 5.8, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nụ cười tươi + lưỡi hồng nhỏ
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(52, 79);
  ctx.bezierCurveTo(54.8, 84.5, 63.2, 84.5, 66, 79);
  ctx.stroke();

  ctx.strokeStyle = "#FB7185";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(56.5, 82.4);
  ctx.bezierCurveTo(58.2, 84, 59.8, 84, 61.5, 82.4);
  ctx.stroke();

  // ---------- 9. Phụ kiện phía trước ----------
  if (equipped.accessory === "acc_bow") {
    ctx.fillStyle = "#F43F5E";
    ctx.strokeStyle = "#9F1239";
    ctx.lineWidth = 2.8;

    ctx.beginPath();
    ctx.moveTo(36, 48);
    ctx.lineTo(24, 41);
    ctx.bezierCurveTo(21, 46, 22, 52, 26, 55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(36, 48);
    ctx.lineTo(47, 41);
    ctx.bezierCurveTo(50, 46, 49, 52, 45, 55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFE4EC";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(36, 48.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (equipped.accessory === "acc_scarf") {
    // Đuôi khăn
    ctx.fillStyle = "#FB7185";
    ctx.strokeStyle = "#9F1239";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(68, 91);
    ctx.lineTo(82, 91);
    ctx.lineTo(85, 108);
    ctx.lineTo(75, 105);
    ctx.lineTo(68, 109);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#FEF3C7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(71, 99);
    ctx.lineTo(82, 99);
    ctx.stroke();

    // Vòng khăn
    ctx.fillStyle = "#F43F5E";
    ctx.strokeStyle = "#9F1239";
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 21, 85, 78, 12, 6);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#FEF3C7";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(34, 91);
    ctx.lineTo(54, 91);
    ctx.moveTo(62, 91);
    ctx.lineTo(86, 91);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (equipped.accessory === "acc_headphones") {
    ctx.strokeStyle = "#0284C7";
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(21, 66);
    ctx.bezierCurveTo(21, 37, 40, 27, 61, 27);
    ctx.bezierCurveTo(82, 27, 101, 37, 101, 66);
    ctx.stroke();

    ctx.fillStyle = "#38BDF8";
    ctx.strokeStyle = "#0369A1";
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 13, 59, 13, 22, 6.5);
    ctx.fill();
    ctx.stroke();
    drawRoundRect(ctx, 96, 59, 13, 22, 6.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FEF08A";
    drawRoundRect(ctx, 17, 64, 4, 12, 2);
    ctx.fill();
    drawRoundRect(ctx, 101, 64, 4, 12, 2);
    ctx.fill();
  }

  // ---------- 10. Kính đeo mắt ----------
  if (equipped.eyewear === "eye_round") {
    ctx.fillStyle = "rgba(224, 242, 254, 0.35)";
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 3;
    for (const cx of [46, 72]) {
      ctx.beginPath();
      ctx.arc(cx, 70, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(56, 70);
    ctx.lineTo(62, 70);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(36, 69);
    ctx.lineTo(25, 67);
    ctx.moveTo(82, 69);
    ctx.lineTo(94, 67);
    ctx.stroke();
  } else if (equipped.eyewear === "eye_shades") {
    ctx.fillStyle = "#0F172A";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 2.6;
    drawRoundRect(ctx, 33, 62, 24, 16, 7);
    ctx.fill();
    ctx.stroke();
    drawRoundRect(ctx, 61, 62, 24, 16, 7);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(57, 68);
    ctx.lineTo(61, 68);
    ctx.moveTo(33, 67);
    ctx.lineTo(24, 65);
    ctx.moveTo(85, 67);
    ctx.lineTo(94, 65);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.72)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(38, 66);
    ctx.lineTo(44, 66);
    ctx.moveTo(66, 66);
    ctx.lineTo(72, 66);
    ctx.stroke();
  } else if (equipped.eyewear === "eye_heart") {
    ctx.fillStyle = "rgba(251, 113, 133, 0.9)";
    ctx.strokeStyle = "#BE123C";
    ctx.lineWidth = 2.6;
    for (const cx of [46, 72]) {
      drawHeartPath(ctx, cx, 61.5, 13.5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(57, 67);
    ctx.lineTo(61, 67);
    ctx.stroke();
    ctx.fillStyle = "#FFF1F2";
    ctx.beginPath();
    ctx.arc(40, 65, 2, 0, Math.PI * 2);
    ctx.arc(66, 65, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (equipped.eyewear === "eye_star") {
    ctx.fillStyle = "#FDE047";
    ctx.strokeStyle = "#CA8A04";
    ctx.lineWidth = 2.6;
    for (const cx of [46, 72]) {
      drawFivePointStar(ctx, cx, 69, 12, 5.2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(55, 68);
    ctx.lineTo(63, 68);
    ctx.stroke();
  }

  // ---------- 11. Mũ đội đỉnh đầu ----------
  if (equipped.hat === "hat_cap") {
    ctx.fillStyle = "#38BDF8";
    ctx.strokeStyle = "#0369A1";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(34, 49);
    ctx.bezierCurveTo(34, 31, 46, 21, 61, 21);
    ctx.bezierCurveTo(76, 21, 88, 31, 88, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FDE047";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(61, 20, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FACC15";
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 30, 47, 71, 6, 3);
    ctx.fill();
    ctx.stroke();
  } else if (equipped.hat === "hat_strawberry") {
    ctx.fillStyle = "#FB7185";
    ctx.strokeStyle = "#BE123C";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(35, 49);
    ctx.bezierCurveTo(35, 30, 47, 21, 61, 21);
    ctx.bezierCurveTo(75, 21, 87, 30, 87, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFF1F2";
    for (const [sx, sy] of [
      [49, 34],
      [61, 31],
      [73, 35],
      [55, 40],
      [67, 40],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#34D399";
    ctx.strokeStyle = "#065F46";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(61, 21);
    ctx.lineTo(53, 15);
    ctx.lineTo(58, 21);
    ctx.lineTo(61, 13);
    ctx.lineTo(64, 21);
    ctx.lineTo(69, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFF1F2";
    ctx.strokeStyle = "#BE123C";
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 31, 44, 60, 9, 4.5);
    ctx.fill();
    ctx.stroke();
  } else if (equipped.hat === "hat_cat_ears") {
    ctx.fillStyle = "#FFE4EC";
    ctx.strokeStyle = "#BE123C";
    ctx.lineWidth = 3.4;
    // Tai trái
    ctx.beginPath();
    ctx.moveTo(31, 48);
    ctx.lineTo(27, 22);
    ctx.lineTo(50, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FDA4AF";
    ctx.beginPath();
    ctx.moveTo(34, 43);
    ctx.lineTo(32, 29);
    ctx.lineTo(44, 38);
    ctx.closePath();
    ctx.fill();

    // Tai phải
    ctx.fillStyle = "#FFE4EC";
    ctx.beginPath();
    ctx.moveTo(91, 48);
    ctx.lineTo(95, 22);
    ctx.lineTo(72, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FDA4AF";
    ctx.beginPath();
    ctx.moveTo(88, 43);
    ctx.lineTo(90, 29);
    ctx.lineTo(78, 38);
    ctx.closePath();
    ctx.fill();
  } else if (equipped.hat === "hat_wizard") {
    ctx.fillStyle = "#7C3AED";
    ctx.strokeStyle = "#4C1D95";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(61, 48, 39, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#8B5CF6";
    ctx.beginPath();
    ctx.moveTo(39, 46);
    ctx.lineTo(56, 12);
    ctx.bezierCurveTo(62, 9, 72, 13, 77, 20);
    ctx.bezierCurveTo(68, 20, 67, 27, 72, 35);
    ctx.lineTo(83, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(42, 42);
    ctx.lineTo(80, 42);
    ctx.stroke();

    drawFourPointStar(ctx, 58, 31.5, 5.8, "#FEF08A");
  } else if (equipped.hat === "hat_crown") {
    ctx.fillStyle = "#FDE047";
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(40, 48);
    ctx.lineTo(36, 24);
    ctx.lineTo(51, 34);
    ctx.lineTo(61, 17);
    ctx.lineTo(71, 34);
    ctx.lineTo(86, 24);
    ctx.lineTo(82, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#F43F5E";
    ctx.beginPath();
    ctx.arc(61, 38, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38BDF8";
    ctx.beginPath();
    ctx.arc(47, 40, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10B981";
    ctx.beginPath();
    ctx.arc(75, 40, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function buildStoryComment(data: StoryShareData): string {
  if (data.commentText && data.commentText.trim()) {
    return data.commentText.trim();
  }
  if (data.installmentRemainingTotal > 0) {
    return "Theo dõi rõ từng khoản cần góp, kế hoạch tài chính vững vàng hơn!";
  }
  if (data.topCategory?.category === "snack") {
    return "Tháng này hơi mê ăn vặt & trà sữa xíu nhưng vẫn vui nha!";
  }
  if (data.topCategory?.category === "food") {
    return "Có thực mới vực được đạo, nhớ dành một phần cho kế hoạch tháng nhé!";
  }
  if (data.topCategory?.category === "shopping") {
    return "Tín đồ chốt đơn đây rồi, tháng sau mình giữ ví thêm xíu nhé!";
  }
  if (data.streakCount >= 3) {
    return "Giữ chuỗi lửa siêu đỉnh, ví luôn an toàn trong tầm tay!";
  }
  if (data.totalExpense === 0) {
    return "Tháng mới tinh tươm, cùng Bé Ví ghi chép thật đều nhé!";
  }
  return "Kiểm soát chi tiêu gọn gàng — tháng sau tiếp tục phát huy nha!";
}

/**
 * Vẽ thẻ ảnh Story 9:16 (1080×1920) trực tiếp lên Canvas 2D.
 */
export function renderStoryCanvas(
  canvas: HTMLCanvasElement,
  data: StoryShareData,
  themeKey: StoryThemeKey = "cream"
) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const theme = STORY_THEMES[themeKey] ?? STORY_THEMES.cream;

  // 1. Nền gradient pastel mềm mại
  const bgGrad = ctx.createLinearGradient(0, 0, CANVAS_W * 0.35, CANVAS_H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.55, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Họa tiết đám mây tròn nhẹ + sao lấp lánh
  ctx.save();
  ctx.fillStyle = theme.isDark
    ? "rgba(255,255,255,0.08)"
    : "rgba(255,255,255,0.52)";
  ctx.beginPath();
  ctx.arc(130, 210, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(960, 420, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(160, 1660, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(940, 1740, 175, 0, Math.PI * 2);
  ctx.fill();

  if (theme.isDark) {
    // Các chấm sao lấp lánh trên nền Đêm Sao Pastel
    ctx.fillStyle = "rgba(254, 240, 138, 0.72)";
    for (const [sx, sy, sr] of [
      [88, 120, 4],
      [230, 250, 5],
      [820, 145, 4],
      [970, 220, 6],
      [95, 560, 5],
      [985, 620, 4],
      [180, 860, 4],
      [920, 890, 5],
      [120, 1790, 5],
      [960, 1810, 4],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  drawFourPointStar(ctx, 130, 355, 22, theme.sparkleColors[0]);
  drawFourPointStar(ctx, 945, 290, 26, theme.sparkleColors[1]);
  drawFourPointStar(ctx, 885, 675, 18, theme.sparkleColors[2]);
  drawFourPointStar(ctx, 168, 705, 16, theme.sparkleColors[1]);

  // Huy hiệu PRO 👑 góc phải trên cho 2 khung VIP độc quyền
  if (theme.proOnly) {
    ctx.save();
    ctx.fillStyle = "#F59E0B";
    ctx.strokeStyle = "#FEF3C7";
    ctx.lineWidth = 4;
    drawRoundRect(ctx, CANVAS_W - 236, 48, 180, 60, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 28px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PRO 👑", CANVAS_W - 146, 79);
    ctx.restore();
  }

  // 2. Nhãn tháng trên cùng
  const monthText = `✨ TỔNG KẾT ${data.monthLabel.toUpperCase()}`;
  ctx.font = `900 32px ${FONT_FAMILY}`;
  const monthMetrics = ctx.measureText(monthText);
  const pillW = Math.min(720, monthMetrics.width + 80);
  const pillX = (CANVAS_W - pillW) / 2;
  const pillY = 104;

  ctx.fillStyle = theme.pillBg;
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 4;
  drawRoundRect(ctx, pillX, pillY, pillW, 74, 37);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.pillText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(monthText, CANVAS_W / 2, pillY + 38);

  // 3. Vòng tròn sân khấu + Bé Ví Chibi mặc đồ thật của người dùng
  const mascotCenterY = 475;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(CANVAS_W / 2, mascotCenterY, 218, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawChibiMascotOnCanvas(
    ctx,
    CANVAS_W / 2,
    mascotCenterY + 6,
    390,
    data.equipped
  );

  // 4. Tên người dùng + huy hiệu Chuỗi lửa
  ctx.fillStyle = theme.isDark ? "#FFFFFF" : theme.titleColor;
  ctx.font = `900 58px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const safeName =
    data.displayName.trim().length > 22
      ? `${data.displayName.trim().slice(0, 21)}…`
      : data.displayName.trim() || "Bạn của TingVí";
  ctx.fillText(safeName, CANVAS_W / 2, 760);

  // Huy hiệu Chuỗi lửa
  const streakLabel =
    data.streakCount > 0
      ? `🔥 Chuỗi ${data.streakCount} kỳ đúng hạn`
      : "🌱 Đang giữ nhịp ví xinh";
  ctx.font = `800 32px ${FONT_FAMILY}`;
  const streakW = Math.min(620, ctx.measureText(streakLabel).width + 68);
  const streakX = (CANVAS_W - streakW) / 2;
  const streakY = 818;
  ctx.fillStyle = "#FEF3C7";
  ctx.strokeStyle = "#FCD34D";
  ctx.lineWidth = 4;
  drawRoundRect(ctx, streakX, streakY, streakW, 64, 32);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#92400E";
  ctx.fillText(streakLabel, CANVAS_W / 2, streakY + 33);

  // 5. Ba thẻ chỉ số bo tròn pastel cực gọn
  const cardX = 88;
  const cardW = CANVAS_W - cardX * 2;
  const cardH = 192;
  const cardGap = 28;
  let currentY = 930;

  const drawStatCard = (opts: {
    y: number;
    iconEmoji: string;
    iconBg: string;
    label: string;
    value: string;
    valueColor: string;
    subtext: string;
  }) => {
    // Đổ bóng mềm kiểu 3D Chibi
    ctx.fillStyle = theme.cardBorder;
    drawRoundRect(ctx, cardX, opts.y + 8, cardW, cardH, 42);
    ctx.fill();

    ctx.fillStyle = theme.cardBg;
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 4;
    drawRoundRect(ctx, cardX, opts.y, cardW, cardH, 42);
    ctx.fill();
    ctx.stroke();

    // Ô icon tròn pastel bên trái
    ctx.fillStyle = opts.iconBg;
    drawRoundRect(ctx, cardX + 34, opts.y + 38, 116, 116, 34);
    ctx.fill();

    ctx.font = `700 58px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.titleColor;
    ctx.fillText(opts.iconEmoji, cardX + 92, opts.y + 100);

    // Chữ bên phải
    const textX = cardX + 182;
    ctx.textAlign = "left";
    ctx.fillStyle = theme.mutedColor;
    ctx.font = `800 30px ${FONT_FAMILY}`;
    ctx.fillText(opts.label, textX, opts.y + 56);

    ctx.fillStyle = opts.valueColor;
    ctx.font = `900 48px ${FONT_FAMILY}`;
    const valueLine = wrapLines(ctx, opts.value, cardW - 216, 1)[0] ?? opts.value;
    ctx.fillText(valueLine, textX, opts.y + 108);

    ctx.fillStyle = theme.mutedColor;
    ctx.font = `700 26px ${FONT_FAMILY}`;
    const subLine = wrapLines(ctx, opts.subtext, cardW - 216, 1)[0] ?? opts.subtext;
    ctx.fillText(subLine, textX, opts.y + 154);
  };

  // Thẻ 1: Tổng chi tháng
  drawStatCard({
    y: currentY,
    iconEmoji: "💸",
    iconBg: "#FFE4EC",
    label: "Tổng chi tháng này",
    value: data.hideAmounts
      ? data.topCategory
        ? `${data.topCategory.percentage}% vào ${data.topCategory.label}`
        : "Đã ẩn số tiền"
      : formatVND(data.totalExpense),
    valueColor: "#E11D48",
    subtext: data.hideAmounts
      ? "Chế độ riêng tư — chỉ khoe tỷ lệ %"
      : data.totalExpense > 0
        ? "Ghi chép rõ ràng từng khoản chi"
        : "Chưa phát sinh khoản chi nào",
  });
  currentY += cardH + cardGap;

  // Thẻ 2: Danh mục tốn nhiều nhất
  const topCat = data.topCategory;
  drawStatCard({
    y: currentY,
    iconEmoji: topCat?.emoji ?? "✨",
    iconBg: "#FEF3C7",
    label: "Danh mục chi nhiều nhất",
    value: topCat ? `${topCat.label} · ${topCat.percentage}%` : "Chưa có dữ liệu",
    valueColor: theme.titleColor,
    subtext: topCat
      ? data.hideAmounts
        ? `Chiếm ${topCat.percentage}% tổng chi tiêu tháng`
        : `${formatVND(topCat.amount)} trong ${data.monthLabel.toLowerCase()}`
      : "Ghi thêm vài khoản để Bé Ví tổng hợp nhé",
  });
  currentY += cardH + cardGap;

  // Thẻ 3: Tổng dư trả góp
  drawStatCard({
    y: currentY,
    iconEmoji: "🧾",
    iconBg: "#E8FBF3",
    label: "Tổng dư trả góp",
    value: data.hideAmounts
      ? data.activeInstallmentCount > 0
        ? `${data.activeInstallmentCount} khoản đang theo dõi`
        : "Chưa có khoản trả góp"
      : formatVND(data.installmentRemainingTotal),
    valueColor: "#059669",
    subtext:
      data.activeInstallmentCount > 0
        ? `${data.activeInstallmentCount} khoản đang được theo dõi`
        : "Các khoản trả góp sẽ xuất hiện tại đây",
  });
  currentY += cardH + 34;

  // 6. Bong bóng lời nhận xét dí dỏm của Bé Ví
  const bubbleH = 148;
  ctx.fillStyle = theme.bubbleBg;
  ctx.strokeStyle = theme.bubbleBorder;
  ctx.lineWidth = 4;
  drawRoundRect(ctx, cardX, currentY, cardW, bubbleH, 38);
  ctx.fill();
  ctx.stroke();

  const comment = `“${buildStoryComment(data)}”`;
  ctx.fillStyle = theme.titleColor;
  ctx.font = `800 32px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = wrapLines(ctx, comment, cardW - 88, 2);
  if (lines.length === 1) {
    ctx.fillText(lines[0], CANVAS_W / 2, currentY + bubbleH / 2);
  } else {
    ctx.fillText(lines[0], CANVAS_W / 2, currentY + bubbleH / 2 - 24);
    ctx.fillText(lines[1], CANVAS_W / 2, currentY + bubbleH / 2 + 24);
  }

  // 7. Chân ảnh mang thương hiệu duy nhất TingVí
  const footerY = 1806;
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 4;
  drawRoundRect(ctx, CANVAS_W / 2 - 255, footerY - 38, 510, 76, 38);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 36px ${FONT_FAMILY}`;
  ctx.fillStyle = "#10B981";
  ctx.fillText("TingVí", CANVAS_W / 2 - 148, footerY + 1);

  ctx.font = `800 26px ${FONT_FAMILY}`;
  ctx.fillStyle = theme.mutedColor;
  ctx.fillText("·  Nhắc kịp hạn, ví luôn an toàn", CANVAS_W / 2 + 66, footerY + 1);
}

export async function renderStoryPngBlob(
  data: StoryShareData,
  themeKey: StoryThemeKey
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("Không thể tạo ảnh trên máy chủ.");
  }
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Dùng font dự phòng
    }
  }
  const canvas = document.createElement("canvas");
  renderStoryCanvas(canvas, data, themeKey);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Không thể tạo tệp ảnh để lưu."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      0.96
    );
  });
}
