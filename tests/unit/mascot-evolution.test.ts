import { describe, expect, it } from "vitest";
import {
  getMascotEvolution,
  getMascotStageForXp,
  resolveMascotEmotion,
} from "@/src/lib/mascot-evolution";

describe("mascot-evolution (5 cấp bậc tiến hóa & 5 cảm xúc động)", () => {
  it("tính chính xác 5 cấp bậc tiến hóa tại mọi mốc biên XP", () => {
    expect(getMascotStageForXp(0)).toBe(1);
    expect(getMascotStageForXp(99)).toBe(1);
    expect(getMascotStageForXp(100)).toBe(2);
    expect(getMascotStageForXp(299)).toBe(2);
    expect(getMascotStageForXp(300)).toBe(3);
    expect(getMascotStageForXp(699)).toBe(3);
    expect(getMascotStageForXp(700)).toBe(4);
    expect(getMascotStageForXp(1499)).toBe(4);
    expect(getMascotStageForXp(1500)).toBe(5);
    expect(getMascotStageForXp(9999)).toBe(5);
  });

  it("tính đúng danh hiệu, phần trăm tiến độ và XP còn thiếu ở từng cấp", () => {
    const s1 = getMascotEvolution(50);
    expect(s1.stage).toBe(1);
    expect(s1.title).toBe("Bé Ví Tập Sự");
    expect(s1.nextStageTitle).toBe("Thợ Săn Tiết Kiệm");
    expect(s1.xpToNext).toBe(50);
    expect(s1.progressPercent).toBe(50);
    expect(s1.isMaxStage).toBe(false);

    const s3 = getMascotEvolution(500);
    expect(s3.stage).toBe(3);
    expect(s3.title).toBe("Kỵ Sĩ Giữ Tiền");
    expect(s3.xpToNext).toBe(200);
    expect(s3.progressPercent).toBe(50);

    const s5 = getMascotEvolution(1800);
    expect(s5.stage).toBe(5);
    expect(s5.title).toBe("Đại Gia TingVí");
    expect(s5.isMaxStage).toBe(true);
    expect(s5.xpToNext).toBe(0);
    expect(s5.progressPercent).toBe(100);
  });

  it("xác định đúng cả 5 trạng thái cảm xúc động theo tình hình tiền bạc thật", () => {
    // 1. Hào hứng khi vừa ghi thu / trúng thưởng
    const excited = resolveMascotEmotion({
      isExcited: true,
      todayTxCount: 1,
      dailyBudgetUsedPercent: 30,
      streakCount: 2,
    });
    expect(excited.emotion).toBe("excited");
    expect(excited.mascotVariant).toBe("happy");

    // 2. Toát mồ hôi / nhắc khéo khi đã tiêu >= 85% hạn mức ngày
    const sweating = resolveMascotEmotion({
      isExcited: false,
      todayTxCount: 2,
      dailyBudgetUsedPercent: 88,
      streakCount: 10,
    });
    expect(sweating.emotion).toBe("sweating");
    expect(sweating.mascotVariant).toBe("alarm");
    expect(sweating.quote).toContain("nhẹ tay");

    // 3. Buồn ngủ / ngóng chờ khi hôm nay chưa ghi khoản nào
    const sleepy = resolveMascotEmotion({
      isExcited: false,
      todayTxCount: 0,
      dailyBudgetUsedPercent: 0,
      streakCount: 3,
    });
    expect(sleepy.emotion).toBe("sleepy");
    expect(sleepy.mascotVariant).toBe("sleepy");

    // 4. Lấp lánh kỷ luật khi chuỗi Streak >= 7 ngày và trong mức an toàn
    const sparkling = resolveMascotEmotion({
      isExcited: false,
      todayTxCount: 2,
      dailyBudgetUsedPercent: 40,
      streakCount: 7,
    });
    expect(sparkling.emotion).toBe("sparkling");
    expect(sparkling.mascotVariant).toBe("king");

    // 5. Vui vẻ / tự hào khi chi tiêu hôm nay gọn trong mức an toàn
    const proud = resolveMascotEmotion({
      isExcited: false,
      todayTxCount: 1,
      dailyBudgetUsedPercent: 35,
      streakCount: 2,
    });
    expect(proud.emotion).toBe("proud");
    expect(proud.mascotVariant).toBe("happy");
  });
});
