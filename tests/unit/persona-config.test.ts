import { describe, expect, it } from "vitest";
import {
  FINANCIAL_GOAL_CONFIGS,
  FINANCIAL_GOAL_LIST,
  getFinancialGoalConfig,
  getPersonaConfig,
  normalizeBudgetMode,
  normalizeCycleStartDay,
  normalizeCycleType,
  normalizeFinancialGoal,
  normalizeUserPersona,
  PERSONA_CONFIGS,
  USER_PERSONA_LIST,
} from "@/src/lib/persona-config";

describe("persona-config", () => {
  it("định nghĩa đầy đủ 4 đối tượng với 4 nút ghim nhanh và 3 nguồn thu hợp lệ", () => {
    expect(USER_PERSONA_LIST).toEqual([
      "student",
      "worker",
      "freelancer",
      "family",
    ]);

    for (const key of USER_PERSONA_LIST) {
      const cfg = PERSONA_CONFIGS[key];
      expect(cfg.id).toBe(key);
      expect(cfg.label.length).toBeGreaterThan(2);
      expect(cfg.incomeSources.length).toBeGreaterThanOrEqual(3);
      expect(cfg.quickPins).toHaveLength(4);
      expect(cfg.priorityBillPresetIds.length).toBeGreaterThanOrEqual(4);
      for (const pin of cfg.quickPins) {
        expect(pin.amount).toBeGreaterThan(0);
        expect(pin.title.length).toBeGreaterThan(0);
      }
    }
  });

  it("khớp chính xác chu kỳ mặc định & cấu hình từng đối tượng", () => {
    expect(PERSONA_CONFIGS.student.defaultCycleType).toBe("weekly");
    expect(PERSONA_CONFIGS.student.incomeSources.map((s) => s.label)).toEqual([
      "Tiền gia đình cho",
      "Làm thêm",
      "Học bổng",
    ]);
    expect(PERSONA_CONFIGS.student.quickPins.map((p) => p.amount)).toEqual([
      35000, 25000, 50000, 20000,
    ]);

    expect(PERSONA_CONFIGS.worker.defaultCycleType).toBe("monthly");
    expect(PERSONA_CONFIGS.worker.incomeSources.map((s) => s.label)).toEqual([
      "Lương",
      "Thưởng",
      "Phụ cấp",
    ]);

    expect(PERSONA_CONFIGS.freelancer.defaultCycleType).toBe("weekly");
    expect(
      PERSONA_CONFIGS.freelancer.incomeSources.map((s) => s.label)
    ).toEqual(["Thu nhập ngày", "Khách thanh toán", "Thưởng thêm"]);

    expect(PERSONA_CONFIGS.family.defaultCycleType).toBe("monthly");
    expect(PERSONA_CONFIGS.family.incomeSources.map((s) => s.label)).toEqual([
      "Góp quỹ chung",
      "Thu nhập gia đình",
      "Khoản thu thêm",
    ]);
  });

  it("định nghĩa đầy đủ 4 mục tiêu tài chính kèm câu lợi ích cụ thể", () => {
    expect(FINANCIAL_GOAL_LIST).toEqual([
      "control_spending",
      "save_goal",
      "group_bills",
      "simple_track",
    ]);

    for (const key of FINANCIAL_GOAL_LIST) {
      const cfg = FINANCIAL_GOAL_CONFIGS[key];
      expect(cfg.id).toBe(key);
      expect(cfg.label.length).toBeGreaterThan(5);
      expect(cfg.benefit.length).toBeGreaterThan(10);
    }
  });

  it("chuẩn hóa an toàn các giá trị không hợp lệ về mặc định", () => {
    expect(normalizeUserPersona("invalid")).toBe("student");
    expect(normalizeUserPersona(null)).toBe("student");
    expect(normalizeUserPersona("worker")).toBe("worker");

    expect(normalizeFinancialGoal("unknown")).toBe("control_spending");
    expect(normalizeFinancialGoal("save_goal")).toBe("save_goal");

    expect(normalizeBudgetMode(undefined)).toBe("wallet_dynamic");
    expect(normalizeBudgetMode("fixed_cap")).toBe("fixed_cap");

    expect(normalizeCycleType("weekly")).toBe("weekly");
    expect(normalizeCycleType("invalid")).toBe("monthly");

    expect(normalizeCycleStartDay(0)).toBe(1);
    expect(normalizeCycleStartDay(40)).toBe(31);
    expect(normalizeCycleStartDay("15")).toBe(15);
    expect(normalizeCycleStartDay("abc")).toBe(1);

    expect(getPersonaConfig("family").id).toBe("family");
    expect(getFinancialGoalConfig("simple_track").id).toBe("simple_track");
  });
});
