import type { TingViMascotVariant } from "@/components/brand/tingvi-mascot";

export type MascotStageLevel = 1 | 2 | 3 | 4 | 5;

export type MascotEmotion =
  | "excited"
  | "proud"
  | "sweating"
  | "sleepy"
  | "sparkling";

export interface MascotStageDef {
  stage: MascotStageLevel;
  minXp: number;
  title: string;
  badgeEmoji: string;
  tagline: string;
  accentBgClass: string;
  accentTextClass: string;
}

export const MASCOT_STAGES: readonly MascotStageDef[] = [
  {
    stage: 1,
    minXp: 0,
    title: "Bé Ví Tập Sự",
    badgeEmoji: "🎀",
    tagline: "Nhỏ xinh chăm chỉ học giữ tiền",
    accentBgClass: "bg-[#E8FBF3] dark:bg-emerald-950/60",
    accentTextClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    stage: 2,
    minXp: 100,
    title: "Thợ Săn Tiết Kiệm",
    badgeEmoji: "🧐",
    tagline: "Kính tròn thông thái soi mọi khoản chi",
    accentBgClass: "bg-[#E0F2FE] dark:bg-sky-950/60",
    accentTextClass: "text-sky-700 dark:text-sky-300",
  },
  {
    stage: 3,
    minXp: 300,
    title: "Kỵ Sĩ Giữ Tiền",
    badgeEmoji: "🛡️",
    tagline: "Áo choàng & khiên sao bảo vệ ví",
    accentBgClass: "bg-[#FFE4EC] dark:bg-rose-950/60",
    accentTextClass: "text-rose-700 dark:text-rose-300",
  },
  {
    stage: 4,
    minXp: 700,
    title: "Phù Thủy Tài Chính",
    badgeEmoji: "🪄",
    tagline: "Mũ sao phép thuật nhân đôi kỷ luật",
    accentBgClass: "bg-[#F3E8FF] dark:bg-violet-950/60",
    accentTextClass: "text-violet-700 dark:text-violet-300",
  },
  {
    stage: 5,
    minXp: 1500,
    title: "Đại Gia TingVí",
    badgeEmoji: "👑",
    tagline: "Vương miện vàng phát sáng đỉnh cao",
    accentBgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
    accentTextClass: "text-amber-800 dark:text-amber-200",
  },
] as const;

export const MASCOT_XP_REWARDS = {
  tx: 10,
  pay_bill: 20,
  streak: 15,
  wheel_spin: 15,
  referral: 20,
} as const;

export interface MascotEvolutionProgress {
  stage: MascotStageLevel;
  title: string;
  badgeEmoji: string;
  tagline: string;
  accentBgClass: string;
  accentTextClass: string;
  currentXp: number;
  minXp: number;
  nextXp: number | null;
  nextStageTitle: string | null;
  xpToNext: number;
  progressPercent: number;
  isMaxStage: boolean;
}

export function getMascotStageForXp(xp: number): MascotStageLevel {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let matched: MascotStageLevel = 1;
  for (const def of MASCOT_STAGES) {
    if (safeXp >= def.minXp) {
      matched = def.stage;
    }
  }
  return matched;
}

export function getMascotEvolution(xp: number): MascotEvolutionProgress {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  const stageNum = getMascotStageForXp(safeXp);
  const currentDef = MASCOT_STAGES[stageNum - 1];
  const nextDef =
    stageNum < 5 ? MASCOT_STAGES[stageNum] : null;

  if (!nextDef) {
    return {
      stage: currentDef.stage,
      title: currentDef.title,
      badgeEmoji: currentDef.badgeEmoji,
      tagline: currentDef.tagline,
      accentBgClass: currentDef.accentBgClass,
      accentTextClass: currentDef.accentTextClass,
      currentXp: safeXp,
      minXp: currentDef.minXp,
      nextXp: null,
      nextStageTitle: null,
      xpToNext: 0,
      progressPercent: 100,
      isMaxStage: true,
    };
  }

  const span = Math.max(1, nextDef.minXp - currentDef.minXp);
  const gainedInStage = Math.max(0, safeXp - currentDef.minXp);
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((gainedInStage / span) * 100))
  );

  return {
    stage: currentDef.stage,
    title: currentDef.title,
    badgeEmoji: currentDef.badgeEmoji,
    tagline: currentDef.tagline,
    accentBgClass: currentDef.accentBgClass,
    accentTextClass: currentDef.accentTextClass,
    currentXp: safeXp,
    minXp: currentDef.minXp,
    nextXp: nextDef.minXp,
    nextStageTitle: nextDef.title,
    xpToNext: Math.max(0, nextDef.minXp - safeXp),
    progressPercent,
    isMaxStage: false,
  };
}

export interface ResolveMascotEmotionInput {
  /** Vừa ghi Thu nhập, trúng quà Vòng quay hoặc Admin duyệt trả thưởng */
  isExcited?: boolean;
  /** Số giao dịch đã ghi hôm nay */
  todayTxCount: number;
  /** % hạn mức ngày đã dùng (0..100+) */
  dailyBudgetUsedPercent: number;
  /** Chuỗi ngày giữ kỷ luật hiện tại */
  streakCount: number;
  /** Trạng thái thẻ tiền hiện tại */
  heroMood?: "happy" | "worried" | "alarm";
}

export interface MascotEmotionState {
  emotion: MascotEmotion;
  label: string;
  mascotVariant: TingViMascotVariant;
  quote: string;
}

/**
 * Xác định 1 trong 5 trạng thái cảm xúc động của Bé Ví theo tình hình tiền bạc thật:
 * 1. excited: vừa có thu nhập / trúng quà / được trao thưởng
 * 2. sweating: đã tiêu >= 85% mức ngày hoặc ví đang báo đỏ
 * 3. sleepy: hôm nay chưa ghi khoản nào
 * 4. sparkling: chuỗi kỷ luật >= 7 ngày
 * 5. proud: chi tiêu trong ngày gọn gàng trong hạn mức an toàn
 */
export function resolveMascotEmotion(
  input: ResolveMascotEmotionInput
): MascotEmotionState {
  if (input.isExcited) {
    return {
      emotion: "excited",
      label: "Hào hứng",
      mascotVariant: "happy",
      quote: "Ting ting! Tin vui tới tấp, nhảy tưng bừng nào!",
    };
  }

  if (
    input.dailyBudgetUsedPercent >= 85 ||
    input.heroMood === "alarm"
  ) {
    return {
      emotion: "sweating",
      label: "Nhắc khéo",
      mascotVariant: "alarm",
      quote: "Hôm nay nhẹ tay xíu nha chủ ơi!",
    };
  }

  if (input.todayTxCount <= 0) {
    return {
      emotion: "sleepy",
      label: "Ngóng chờ",
      mascotVariant: "sleepy",
      quote: "Hôm nay chưa ghi khoản nào, chạm + kể Bé nghe nha!",
    };
  }

  if (input.streakCount >= 7) {
    return {
      emotion: "sparkling",
      label: "Kỷ luật",
      mascotVariant: "king",
      quote: `Chuỗi ${input.streakCount} ngày siêu đỉnh, giữ lửa nhé chủ!`,
    };
  }

  return {
    emotion: "proud",
    label: "Tự hào",
    mascotVariant: "happy",
    quote: "Ví hôm nay gọn gàng chuẩn chỉnh luôn!",
  };
}
