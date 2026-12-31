import type { ItemType } from "@/types/database";
import {
  DEFAULT_TIMEZONE,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";

export interface PaymentHistoryRecord {
  id: string;
  item_id: string;
  paid_at: string;
  due_date_snapshot: string;
  paid_amount: number;
  my_share_amount: number;
  currency: string;
  note: string | null;
  item_name: string;
  item_category: string;
  item_type: ItemType;
  split_count: number;
  is_variable_amount: boolean;
}

export interface MonthlySpendingPoint {
  monthKey: string; // YYYY-MM
  label: string; // T07, T08...
  fullLabel: string; // Tháng 07/2026
  total_my_share: number;
  total_paid: number;
  count: number;
  diff_percent: number;
  is_anomaly: boolean;
}

export interface MonthlySpendingSeries {
  months: MonthlySpendingPoint[];
  average_amount: number;
  total_6m_amount: number;
  total_6m_count: number;
  anomaly_months: MonthlySpendingPoint[];
}

export type HistoryExportRange = "this_month" | "6_months" | "all";

export function getMonthKeyInHoChiMinh(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp.slice(0, 7);
  }
  const todayStr = getTodayInHoChiMinh(date);
  return todayStr.slice(0, 7);
}

export function getRecentMonthKeys(
  count: number = 6,
  referenceDate: Date = new Date()
): Array<{ monthKey: string; label: string; fullLabel: string }> {
  const todayStr = getTodayInHoChiMinh(referenceDate);
  const { year, month } = parseISODate(todayStr);

  const buckets: Array<{ monthKey: string; label: string; fullLabel: string }> =
    [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const totalMonths = year * 12 + (month - 1) - offset;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = (totalMonths % 12) + 1;
    const mm = String(targetMonth).padStart(2, "0");
    buckets.push({
      monthKey: `${targetYear}-${mm}`,
      label: `T${targetMonth}`,
      fullLabel: `Tháng ${mm}/${targetYear}`,
    });
  }

  return buckets;
}

/**
 * Tổng hợp chi tiêu 6 tháng gần nhất (dựa trên my_share_amount).
 * Tính mức trung bình các tháng có dữ liệu và đánh dấu bất thường nếu cao hơn trung bình >= 15%.
 */
export function buildSixMonthSeries(
  records: PaymentHistoryRecord[],
  options?: { onlyVariable?: boolean; referenceDate?: Date }
): MonthlySpendingSeries {
  const onlyVariable = Boolean(options?.onlyVariable);
  const monthBuckets = getRecentMonthKeys(6, options?.referenceDate);

  const accumulator = new Map<
    string,
    { totalMyShare: number; totalPaid: number; count: number }
  >();
  for (const bucket of monthBuckets) {
    accumulator.set(bucket.monthKey, {
      totalMyShare: 0,
      totalPaid: 0,
      count: 0,
    });
  }

  for (const rec of records) {
    if (onlyVariable && !rec.is_variable_amount) continue;
    const monthKey = getMonthKeyInHoChiMinh(rec.paid_at);
    const slot = accumulator.get(monthKey);
    if (!slot) continue;
    slot.totalMyShare += Math.round(rec.my_share_amount);
    slot.totalPaid += Math.round(rec.paid_amount);
    slot.count += 1;
  }

  const rawPoints = monthBuckets.map((bucket) => {
    const slot = accumulator.get(bucket.monthKey)!;
    return {
      ...bucket,
      total_my_share: slot.totalMyShare,
      total_paid: slot.totalPaid,
      count: slot.count,
    };
  });

  const activeMonths = rawPoints.filter((m) => m.total_my_share > 0);
  const total6mAmount = rawPoints.reduce((s, m) => s + m.total_my_share, 0);
  const total6mCount = rawPoints.reduce((s, m) => s + m.count, 0);
  const averageAmount =
    activeMonths.length > 0
      ? Math.round(total6mAmount / activeMonths.length)
      : 0;

  const months: MonthlySpendingPoint[] = rawPoints.map((point) => {
    const diffPercent =
      averageAmount > 0 && point.total_my_share > 0
        ? Math.round(
            ((point.total_my_share - averageAmount) / averageAmount) * 100
          )
        : 0;
    const isAnomaly =
      activeMonths.length >= 2 &&
      averageAmount > 0 &&
      point.total_my_share > 0 &&
      diffPercent >= 15;

    return {
      ...point,
      diff_percent: diffPercent,
      is_anomaly: isAnomaly,
    };
  });

  return {
    months,
    average_amount: averageAmount,
    total_6m_amount: total6mAmount,
    total_6m_count: total6mCount,
    anomaly_months: months.filter((m) => m.is_anomaly),
  };
}

export function filterHistoryByRange(
  records: PaymentHistoryRecord[],
  range: HistoryExportRange,
  referenceDate: Date = new Date()
): PaymentHistoryRecord[] {
  if (range === "all") return records;

  const recentKeys = new Set(
    getRecentMonthKeys(range === "this_month" ? 1 : 6, referenceDate).map(
      (b) => b.monthKey
    )
  );

  return records.filter((rec) =>
    recentKeys.has(getMonthKeyInHoChiMinh(rec.paid_at))
  );
}

const ITEM_TYPE_VI: Record<ItemType, string> = {
  fixed_bill: "Hóa đơn cố định",
  subscription: "Gói đăng ký",
  trial: "Dùng thử (Trial)",
};

export function csvEscapeCell(
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatVnPaidDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: DEFAULT_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Tạo nội dung CSV có tiền tố UTF-8 BOM (\uFEFF) và escape chuẩn RFC-4180
 * để Excel / Google Sheets mở tiếng Việt có dấu hoàn hảo.
 */
export function buildPaymentHistoryCsv(records: PaymentHistoryRecord[]): string {
  const headers = [
    "Ngày thanh toán",
    "Tên khoản chi",
    "Danh mục",
    "Loại",
    "Tổng số tiền (VNĐ)",
    "Số người chia",
    "Phần của bạn (VNĐ)",
    "Trạng thái",
    "Ghi chú",
  ];

  const lines = [headers.map(csvEscapeCell).join(",")];

  for (const rec of records) {
    lines.push(
      [
        formatVnPaidDate(rec.paid_at),
        rec.item_name,
        rec.item_category,
        ITEM_TYPE_VI[rec.item_type] ?? rec.item_type,
        Math.round(rec.paid_amount),
        rec.split_count,
        Math.round(rec.my_share_amount),
        "Đã thanh toán",
        rec.note ?? "",
      ]
        .map(csvEscapeCell)
        .join(",")
    );
  }

  return `\uFEFF${lines.join("\r\n")}`;
}
