import { describe, expect, it } from "vitest";
import {
  calculateMyShare,
  calculateTotalMonthlyBurn,
} from "@/src/lib/billing-date";
import {
  generateInviteCode,
  getGroupIconOption,
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  isValidInviteCodeFormat,
  makeContributionKey,
  MAX_GROUP_MEMBERS,
  normalizeInviteCode,
  resolveReminderRecipients,
} from "@/src/lib/groups";

describe("groups helper: mã mời 6 ký tự & cấu hình nhóm", () => {
  it("sinh mã mời ngẫu nhiên đúng 6 ký tự in hoa + số và không chứa 0/O/1/I", () => {
    expect(INVITE_CODE_LENGTH).toBe(6);
    expect(MAX_GROUP_MEMBERS).toBe(10);
    expect(INVITE_CODE_ALPHABET).not.toMatch(/[0O1I]/);

    for (let i = 0; i < 100; i += 1) {
      const code = generateInviteCode();
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[A-Z0-9]{6}$/);
      expect(code).not.toMatch(/[0O1I]/);
      expect(isValidInviteCodeFormat(code)).toBe(true);
    }
  });

  it("chuẩn hóa mã mời nhập có khoảng trắng/gạch nối/chữ thường", () => {
    expect(normalizeInviteCode(" k7m-9p2 ")).toBe("K7M9P2");
    expect(isValidInviteCodeFormat("k7m 9p2")).toBe(true);
    expect(isValidInviteCodeFormat("ABC")).toBe(false);
    expect(isValidInviteCodeFormat("ABC12!")).toBe(false);
  });

  it("trả về biểu tượng mặc định an toàn nếu icon không tồn tại", () => {
    expect(getGroupIconOption("home").label).toBe("Phòng trọ");
    expect(getGroupIconOption("unknown-icon").key).toBe("users");
  });
});

describe("groups helper: tính phần tiền & chọn danh sách thành viên nhận nhắc hạn", () => {
  it("tính chuẩn phần tiền cá nhân (amount / split_count) cho khoản nhóm và tổng chi tháng", () => {
    expect(calculateMyShare(6_000_000, 4)).toBe(1_500_000);
    expect(calculateMyShare(260_000, 4)).toBe(65_000);

    const burn = calculateTotalMonthlyBurn([
      {
        amount: 6_000_000,
        split_count: 4,
        billing_cycle: "monthly",
        custom_interval_days: null,
        item_type: "fixed_bill",
        status: "active",
      },
      {
        amount: 260_000,
        split_count: 4,
        billing_cycle: "monthly",
        custom_interval_days: null,
        item_type: "subscription",
        status: "active",
      },
    ]);
    expect(burn).toBe(1_565_000);
  });

  it("lọc đúng danh sách thành viên nhận nhắc hạn nhóm: bỏ qua người đã đóng và kiểm tra reminder_hour riêng", () => {
    const reminderHourByUserId = new Map<string, number | null>([
      ["u1", 8],
      ["u2", 8],
      ["u3", 20],
      ["u4", null], // mặc định 08:00
    ]);

    // u2 đã tự tích "Tôi đã đóng" cho kỳ 2026-06-05
    const contributedKeys = new Set<string>([
      makeContributionKey("item-1", "2026-06-05", "u2"),
    ]);

    // Tại 08:00 giờ VN -> u1 và u4 nhận, u2 bỏ qua (đã đóng), u3 bỏ qua (khác giờ 20:00)
    const at8 = resolveReminderRecipients({
      itemId: "item-1",
      itemOwnerUserId: "u1",
      groupId: "group-1",
      dueDate: "2026-06-05",
      groupMemberIds: ["u1", "u2", "u3", "u4"],
      reminderHourByUserId,
      contributedKeys,
      currentHourVn: 8,
      force: false,
    });

    expect(at8.recipientUserIds).toEqual(["u1", "u4"]);
    expect(at8.skippedPaidCount).toBe(1);
    expect(at8.skippedHourCount).toBe(1);

    // Tại 20:00 giờ VN -> chỉ u3 nhận
    const at20 = resolveReminderRecipients({
      itemId: "item-1",
      itemOwnerUserId: "u1",
      groupId: "group-1",
      dueDate: "2026-06-05",
      groupMemberIds: ["u1", "u2", "u3", "u4"],
      reminderHourByUserId,
      contributedKeys,
      currentHourVn: 20,
      force: false,
    });
    expect(at20.recipientUserIds).toEqual(["u3"]);
    expect(at20.skippedPaidCount).toBe(1);
    expect(at20.skippedHourCount).toBe(2);

    // Khi Admin gọi force=true -> bỏ qua kiểm tra giờ nhưng VẪN không làm phiền u2 đã đóng
    const forced = resolveReminderRecipients({
      itemId: "item-1",
      itemOwnerUserId: "u1",
      groupId: "group-1",
      dueDate: "2026-06-05",
      groupMemberIds: ["u1", "u2", "u3", "u4"],
      reminderHourByUserId,
      contributedKeys,
      currentHourVn: 14,
      force: true,
    });
    expect(forced.recipientUserIds).toEqual(["u1", "u3", "u4"]);
    expect(forced.skippedPaidCount).toBe(1);
    expect(forced.skippedHourCount).toBe(0);
  });

  it("giữ nguyên luồng nhắc riêng cho khoản cá nhân (groupId = null)", () => {
    const reminderHourByUserId = new Map<string, number | null>([["u1", 9]]);
    const res = resolveReminderRecipients({
      itemId: "item-personal",
      itemOwnerUserId: "u1",
      groupId: null,
      dueDate: "2026-06-05",
      groupMemberIds: [],
      reminderHourByUserId,
      contributedKeys: new Set(),
      currentHourVn: 9,
      force: false,
    });
    expect(res.recipientUserIds).toEqual(["u1"]);
    expect(res.skippedPaidCount).toBe(0);
    expect(res.skippedHourCount).toBe(0);
  });
});
