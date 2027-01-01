/**
 * Tạo nội dung bảng chi tiêu chuẩn UTF-8 BOM (\uFEFF) để mở trực tiếp bằng
 * Microsoft Excel hoặc Google Sheets hiển thị 100% đúng tiếng Việt.
 */

export const UTF8_BOM = "\uFEFF";

export interface TxExcelExportRow {
  occurredAt: string;
  type: "expense" | "income";
  categoryLabel: string;
  amount: number;
  walletName: string;
  note: string;
}

export function escapeCsvCell(
  value: string | number | null | undefined
): string {
  const raw = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function formatVnDateTimeForExcel(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const parts = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(d);
    const dd = parts.find((p) => p.type === "day")?.value ?? "01";
    const mm = parts.find((p) => p.type === "month")?.value ?? "01";
    const yyyy = parts.find((p) => p.type === "year")?.value ?? "2027";
    const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
    const mi = parts.find((p) => p.type === "minute")?.value ?? "00";
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  } catch {
    return iso;
  }
}

export function buildTransactionsExcelCsv(rows: TxExcelExportRow[]): string {
  const header = [
    "Ngày giờ",
    "Loại (Chi/Thu)",
    "Danh mục",
    "Số tiền (VND)",
    "Ví",
    "Ghi chú",
  ]
    .map(escapeCsvCell)
    .join(",");

  let totalIncome = 0;
  let totalExpense = 0;

  const dataLines = rows.map((row) => {
    const safeAmount = Math.max(0, Math.round(Number(row.amount) || 0));
    if (row.type === "income") totalIncome += safeAmount;
    else totalExpense += safeAmount;

    return [
      formatVnDateTimeForExcel(row.occurredAt),
      row.type === "income" ? "Thu" : "Chi",
      row.categoryLabel,
      safeAmount,
      row.walletName || "Khác",
      row.note || "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  const net = totalIncome - totalExpense;
  const summaryLines = [
    "",
    ["Tổng thu", "", "", totalIncome, "", ""].map(escapeCsvCell).join(","),
    ["Tổng chi", "", "", totalExpense, "", ""].map(escapeCsvCell).join(","),
    ["Chênh lệch", "", "", net, "", ""].map(escapeCsvCell).join(","),
  ];

  return `${UTF8_BOM}${[header, ...dataLines, ...summaryLines].join("\r\n")}\r\n`;
}
