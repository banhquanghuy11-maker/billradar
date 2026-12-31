import { describe, expect, it } from "vitest";
import {
  AVATAR_PRESETS,
  COVER_THEMES,
  getCoverThemeMeta,
  isAvatarPreset,
  isValidAvatarValue,
} from "@/src/lib/avatar-presets";
import { computeGamification } from "@/src/lib/gamification";

describe("avatar-presets & cover themes", () => {
  it("cung cấp đủ 6 linh vật TingVí và 6 chủ đề ảnh bìa hợp lệ", () => {
    expect(AVATAR_PRESETS).toHaveLength(6);
    expect(COVER_THEMES).toHaveLength(6);

    for (const preset of AVATAR_PRESETS) {
      expect(isAvatarPreset(preset.id)).toBe(true);
      expect(isValidAvatarValue(preset.id)).toBe(true);
    }

    expect(isAvatarPreset("preset:unknown")).toBe(false);
    expect(isValidAvatarValue("https://abc.supabase.co/storage/v1/object/public/avatars/u/a.webp")).toBe(true);
    expect(isValidAvatarValue("javascript:alert(1)")).toBe(false);
    expect(getCoverThemeMeta("sunset").key).toBe("sunset");
    expect(getCoverThemeMeta("nonexistent").key).toBe("emerald");
  });
});

describe("gamification: chuỗi lửa đúng hạn (Streak) & 6 huy hiệu thành tích", () => {
  it("tính đúng chuỗi hiện tại, kỷ lục cao nhất và mở khóa đủ 6 huy hiệu", () => {
    const summary = computeGamification({
      todayIso: "2026-06-10",
      payments: [
        { paid_at: "2026-03-04T02:00:00Z", due_date_snapshot: "2026-03-05" }, // đúng hạn (1)
        { paid_at: "2026-04-05T10:00:00Z", due_date_snapshot: "2026-04-05" }, // đúng hạn (2)
        { paid_at: "2026-05-03T05:00:00Z", due_date_snapshot: "2026-05-05" }, // đúng hạn (3)
      ],
      items: [
        { item_type: "fixed_bill", status: "active", next_due_date: "2026-06-15" },
        { item_type: "trial", status: "cancelled", next_due_date: "2026-05-20" },
      ],
      groupsCount: 2,
      hasBankConfig: true,
    });

    expect(summary.onTimeCount).toBe(3);
    expect(summary.currentStreak).toBe(3);
    expect(summary.bestStreak).toBe(3);
    expect(summary.cancelledTrialsCount).toBe(1);
    expect(summary.groupsCount).toBe(2);
    expect(summary.badges).toHaveLength(6);

    const byId = new Map(summary.badges.map((b) => [b.id, b]));
    expect(byId.get("first-step")?.unlocked).toBe(true);
    expect(byId.get("streak-3")?.unlocked).toBe(true);
    expect(byId.get("streak-10")?.unlocked).toBe(false);
    expect(byId.get("streak-10")?.progressPercent).toBe(30);
    expect(byId.get("trial-hunter")?.unlocked).toBe(true);
    expect(byId.get("team-player")?.unlocked).toBe(true);
    expect(byId.get("qr-pro")?.unlocked).toBe(true);
    expect(summary.unlockedBadgesCount).toBe(5);
  });

  it("reset currentStreak về 0 khi có hóa đơn quá hạn nhưng vẫn giữ kỷ lục bestStreak", () => {
    const summary = computeGamification({
      todayIso: "2026-06-20",
      payments: [
        { paid_at: "2026-03-04T02:00:00Z", due_date_snapshot: "2026-03-05" },
        { paid_at: "2026-04-04T02:00:00Z", due_date_snapshot: "2026-04-05" },
        { paid_at: "2026-05-04T02:00:00Z", due_date_snapshot: "2026-05-05" },
      ],
      items: [
        { item_type: "fixed_bill", status: "active", next_due_date: "2026-06-15" }, // quá hạn 5 ngày
      ],
      groupsCount: 0,
      hasBankConfig: false,
    });

    expect(summary.currentStreak).toBe(0);
    expect(summary.bestStreak).toBe(3);
  });
});
