import type {
  BudgetMode,
  CycleType,
  FinancialGoal,
  UserPersona,
} from "@/types/database";

export interface PersonaIncomeSource {
  id: string;
  label: string;
  emoji: string;
  /** Map về danh mục thu nhập chuẩn trong transactions.category */
  txCategory: "salary" | "bonus" | "other_income";
}

export interface PersonaQuickPinSeed {
  title: string;
  amount: number;
  category: string;
  emoji: string;
}

export interface PersonaConfig {
  id: UserPersona;
  label: string;
  shortLabel: string;
  emoji: string;
  subtitle: string;
  defaultCycleType: CycleType;
  defaultCycleStartDay: number;
  incomeSources: PersonaIncomeSource[];
  quickPins: PersonaQuickPinSeed[];
  priorityBillPresetIds: string[];
}

export interface FinancialGoalConfig {
  id: FinancialGoal;
  label: string;
  shortLabel: string;
  emoji: string;
  /** 1 dòng lợi ích cụ thể TingVí sẽ tự điều chỉnh cho người dùng */
  benefit: string;
  badgeText: string;
}

export const USER_PERSONA_LIST: UserPersona[] = [
  "student",
  "worker",
  "freelancer",
  "family",
];

export const FINANCIAL_GOAL_LIST: FinancialGoal[] = [
  "control_spending",
  "save_goal",
  "group_bills",
  "simple_track",
];

export const PERSONA_CONFIGS: Record<UserPersona, PersonaConfig> = {
  student: {
    id: "student",
    label: "Sinh viên",
    shortLabel: "Sinh viên",
    emoji: "🎓",
    subtitle: "Tiền gia đình, làm thêm, chia bill trọ",
    defaultCycleType: "weekly",
    defaultCycleStartDay: 1,
    incomeSources: [
      {
        id: "family_support",
        label: "Tiền gia đình cho",
        emoji: "🏠",
        txCategory: "other_income",
      },
      {
        id: "part_time",
        label: "Làm thêm",
        emoji: "💼",
        txCategory: "salary",
      },
      {
        id: "scholarship",
        label: "Học bổng",
        emoji: "🎓",
        txCategory: "bonus",
      },
    ],
    quickPins: [
      { title: "Cơm", amount: 35000, category: "food", emoji: "🍚" },
      { title: "Trà sữa/Cafe", amount: 25000, category: "snack", emoji: "🧋" },
      { title: "Xăng/Gửi xe", amount: 50000, category: "transport", emoji: "⛽" },
      { title: "Học tập", amount: 20000, category: "other", emoji: "📚" },
    ],
    priorityBillPresetIds: ["rent", "utilities", "telecom", "parking"],
  },
  worker: {
    id: "worker",
    label: "Người đi làm",
    shortLabel: "Đi làm",
    emoji: "💼",
    subtitle: "Nhận lương theo tháng, cân đối chi tiêu",
    defaultCycleType: "monthly",
    defaultCycleStartDay: 1,
    incomeSources: [
      {
        id: "salary",
        label: "Lương",
        emoji: "💰",
        txCategory: "salary",
      },
      {
        id: "bonus",
        label: "Thưởng",
        emoji: "🎁",
        txCategory: "bonus",
      },
      {
        id: "allowance",
        label: "Phụ cấp",
        emoji: "✨",
        txCategory: "other_income",
      },
    ],
    quickPins: [
      { title: "Ăn trưa", amount: 45000, category: "food", emoji: "🍱" },
      { title: "Cà phê", amount: 30000, category: "snack", emoji: "☕" },
      { title: "Xăng xe", amount: 70000, category: "transport", emoji: "⛽" },
      { title: "Đi chợ", amount: 100000, category: "shopping", emoji: "🛒" },
    ],
    priorityBillPresetIds: ["rent", "utilities", "telecom", "parking"],
  },
  freelancer: {
    id: "freelancer",
    label: "Thu nhập linh hoạt / Tự do",
    shortLabel: "Tự do",
    emoji: "⚡",
    subtitle: "Thu theo ngày/dự án, không lương cứng",
    defaultCycleType: "weekly",
    defaultCycleStartDay: 1,
    incomeSources: [
      {
        id: "daily_income",
        label: "Thu nhập ngày",
        emoji: "💵",
        txCategory: "salary",
      },
      {
        id: "client_payment",
        label: "Khách thanh toán",
        emoji: "🤝",
        txCategory: "salary",
      },
      {
        id: "extra_bonus",
        label: "Thưởng thêm",
        emoji: "🎉",
        txCategory: "bonus",
      },
    ],
    quickPins: [
      { title: "Xăng/Sạc pin", amount: 50000, category: "transport", emoji: "⚡" },
      { title: "Ăn ngoài", amount: 35000, category: "food", emoji: "🍜" },
      { title: "Nước uống", amount: 15000, category: "snack", emoji: "🥤" },
      { title: "Bảo dưỡng xe", amount: 100000, category: "transport", emoji: "🔧" },
    ],
    priorityBillPresetIds: ["telecom", "utilities", "parking", "rent"],
  },
  family: {
    id: "family",
    label: "Gia đình / Ở ghép",
    shortLabel: "Gia đình",
    emoji: "🏡",
    subtitle: "Quỹ chung, đi chợ, hóa đơn điện nước",
    defaultCycleType: "monthly",
    defaultCycleStartDay: 1,
    incomeSources: [
      {
        id: "shared_fund",
        label: "Góp quỹ chung",
        emoji: "🏡",
        txCategory: "other_income",
      },
      {
        id: "family_income",
        label: "Thu nhập gia đình",
        emoji: "💰",
        txCategory: "salary",
      },
      {
        id: "extra_income",
        label: "Khoản thu thêm",
        emoji: "🎁",
        txCategory: "bonus",
      },
    ],
    quickPins: [
      { title: "Đi chợ", amount: 150000, category: "food", emoji: "🥬" },
      { title: "Ăn uống", amount: 100000, category: "food", emoji: "🍲" },
      { title: "Đồ dùng nhà", amount: 80000, category: "shopping", emoji: "🧴" },
      { title: "Con cái", amount: 100000, category: "other", emoji: "🧸" },
    ],
    priorityBillPresetIds: ["utilities", "rent", "telecom", "parking"],
  },
};

export const FINANCIAL_GOAL_CONFIGS: Record<FinancialGoal, FinancialGoalConfig> =
  {
    control_spending: {
      id: "control_spending",
      label: "Hết cảnh cuối tháng rỗng túi",
      shortLabel: "Kiểm soát nhịp chi",
      emoji: "🛡️",
      benefit: "Tự tính số tiền được tiêu mỗi ngày từ số dư thật trong ví.",
      badgeText: "Kiểm soát nhịp chi",
    },
    save_goal: {
      id: "save_goal",
      label: "Gom tiền đạt mục tiêu",
      shortLabel: "Gom tiền mục tiêu",
      emoji: "🐷",
      benefit: "Đặt Ống heo 1 chạm lên đầu và nhắc trích 10–20% khi có tiền về.",
      badgeText: "Mua đồ · Dự phòng",
    },
    group_bills: {
      id: "group_bills",
      label: "Quản lý tiền trọ & Quỹ gia đình",
      shortLabel: "Tiền trọ & Nhóm",
      emoji: "🏠",
      benefit: "Ưu tiên hóa đơn tạm tính sắp tới hạn và lối tắt chia nhóm nhanh.",
      badgeText: "Hóa đơn & Chia nhóm",
    },
    simple_track: {
      id: "simple_track",
      label: "Chỉ muốn biết tiền bay đi đâu",
      shortLabel: "Ghi gọn, không áp lực",
      emoji: "📝",
      benefit: "Hiện tổng chi tháng & Top 3 mục tốn nhất, không cảnh báo áp lực.",
      badgeText: "Ghi siêu gọn",
    },
  };

export function normalizeUserPersona(
  raw: string | null | undefined
): UserPersona {
  if (
    raw === "student" ||
    raw === "worker" ||
    raw === "freelancer" ||
    raw === "family"
  ) {
    return raw;
  }
  return "student";
}

export function normalizeFinancialGoal(
  raw: string | null | undefined
): FinancialGoal {
  if (
    raw === "control_spending" ||
    raw === "save_goal" ||
    raw === "group_bills" ||
    raw === "simple_track"
  ) {
    return raw;
  }
  return "control_spending";
}

export function normalizeBudgetMode(
  raw: string | null | undefined
): BudgetMode {
  if (raw === "wallet_dynamic" || raw === "fixed_cap") {
    return raw;
  }
  return "wallet_dynamic";
}

export function normalizeCycleType(raw: string | null | undefined): CycleType {
  if (raw === "weekly" || raw === "monthly") {
    return raw;
  }
  return "monthly";
}

export function normalizeCycleStartDay(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(31, Math.round(n)));
}

export function getPersonaConfig(
  raw: string | null | undefined
): PersonaConfig {
  return PERSONA_CONFIGS[normalizeUserPersona(raw)];
}

export function getFinancialGoalConfig(
  raw: string | null | undefined
): FinancialGoalConfig {
  return FINANCIAL_GOAL_CONFIGS[normalizeFinancialGoal(raw)];
}
