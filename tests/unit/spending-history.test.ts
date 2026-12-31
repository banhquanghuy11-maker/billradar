import { describe, expect, it } from "vitest";
import {
  getCurrentHourInHoChiMinh,
  isReminderHourMatch,
} from "@/src/lib/billing-date";
import {
  buildPaymentHistoryCsv,
  buildSixMonthSeries,
  filterHistoryByRange,
  type PaymentHistoryRecord,
} from "@/src/lib/spending-history";

const SAMPLE_RECORDS: PaymentHistoryRecord[] = [
  {
    id: "1",
    item_id: "i1",
    paid_at: "2026-07-10T02:00:00Z", // 09:00 VN tháng 7
    due_date_snapshot: "2026-07-10",
    paid_amount: 500000,
    my_share_amount: 250000,
    currency: "VND",
    note: "Chỉ số điện thấp",
    item_name: "Tiền Điện & Nước",
    item_category: "Nhà ở",
    item_type: "fixed_bill",
    split_count: 2,
    is_variable_amount: true,
  },
  {
    id: "2",
    item_id: "i1",
    paid_at: "2026-08-10T02:00:00Z",
    due_date_snapshot: "2026-08-10",
    paid_amount: 520000,
    my_share_amount: 260000,
    currency: "VND",
    note: null,
    item_name: "Tiền Điện & Nước",
    item_category: "Nhà ở",
    item_type: "fixed_bill",
    split_count: 2,
    is_variable_amount: true,
  },
  {
    id: "3",
    item_id: "i1",
    paid_at: "2026-12-10T02:00:00Z",
    due_date_snapshot: "2026-12-10",
    paid_amount: 900000,
    my_share_amount: 450000,
    currency: "VND",
    note: 'Bật điều hòa, "nóng" lắm',
    item_name: "Tiền Điện & Nước",
    item_category: "Nhà ở",
    item_type: "fixed_bill",
    split_count: 2,
    is_variable_amount: true,
  },
  {
    id: "4",
    item_id: "i2",
    paid_at: "2026-12-05T02:00:00Z",
    due_date_snapshot: "2026-12-05",
    paid_amount: 3000000,
    my_share_amount: 3000000,
    currency: "VND",
    note: null,
    item_name: "Tiền phòng trọ",
    item_category: "Nhà ở",
    item_type: "fixed_bill",
    split_count: 1,
    is_variable_amount: false,
  },
];

describe("spending-history: biểu đồ 6 tháng, cảnh báo bất thường & xuất CSV", () => {
  it("tính đúng trung bình các tháng có dữ liệu và phát hiện tháng tăng >= 15% cho khoản biến động", () => {
    const refDate = new Date("2026-12-20T05:00:00Z");
    const series = buildSixMonthSeries(SAMPLE_RECORDS, {
      onlyVariable: true,
      referenceDate: refDate,
    });

    expect(series.months).toHaveLength(6);
    expect(series.months[0].monthKey).toBe("2026-07");
    expect(series.months[5].monthKey).toBe("2026-12");

    // 3 tháng có dữ liệu: 250k, 260k, 450k -> TB = 320.000
    expect(series.average_amount).toBe(320000);
    // Tháng 12: (450000 - 320000) / 320000 = +41% -> bất thường!
    expect(series.months[5].is_anomaly).toBe(true);
    expect(series.months[5].diff_percent).toBe(41);
    expect(series.anomaly_months).toHaveLength(1);
  });

  it("lọc đúng phạm vi Tháng này / 6 tháng / Tất cả", () => {
    const refDate = new Date("2026-12-20T05:00:00Z");
    expect(filterHistoryByRange(SAMPLE_RECORDS, "this_month", refDate)).toHaveLength(2);
    expect(filterHistoryByRange(SAMPLE_RECORDS, "6_months", refDate)).toHaveLength(4);
    expect(filterHistoryByRange(SAMPLE_RECORDS, "all", refDate)).toHaveLength(4);
  });

  it("tạo file CSV có UTF-8 BOM, đủ 9 cột tiếng Việt và escape đúng dấu phẩy / ngoặc kép", () => {
    const csv = buildPaymentHistoryCsv(SAMPLE_RECORDS);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(
      "Ngày thanh toán,Tên khoản chi,Danh mục,Loại,Tổng số tiền (VNĐ),Số người chia,Phần của bạn (VNĐ),Trạng thái,Ghi chú"
    );
    // Kiểm tra escape dấu phẩy và dấu ngoặc kép
    expect(csv).toContain('"Bật điều hòa, ""nóng"" lắm"');
  });
});

describe("reminder_hour: múi giờ Việt Nam & khớp khung giờ nhắc", () => {
  it("chuyển đổi đúng giờ Việt Nam (UTC+7) và khớp khung giờ của người dùng", () => {
    // 01:15 UTC = 08:15 giờ Việt Nam
    expect(getCurrentHourInHoChiMinh(new Date("2026-12-31T01:15:00Z"))).toBe(8);
    // 14:05 UTC = 21:05 giờ Việt Nam
    expect(getCurrentHourInHoChiMinh(new Date("2026-12-31T14:05:00Z"))).toBe(21);
    // 00:00 UTC = 07:00 giờ Việt Nam
    expect(getCurrentHourInHoChiMinh(new Date("2026-12-31T00:00:00Z"))).toBe(7);

    expect(isReminderHourMatch(8, 8)).toBe(true);
    expect(isReminderHourMatch(null, 8)).toBe(true); // mặc định 8h
    expect(isReminderHourMatch(20, 8)).toBe(false);
    expect(isReminderHourMatch(20, 20)).toBe(true);
  });
});
