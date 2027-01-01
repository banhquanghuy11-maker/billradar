import { daysInMonth, getTodayInHoChiMinh } from "@/src/lib/billing-date";

export type InstallmentStatus = "overdue" | "due_soon" | "upcoming" | "completed";
export type InstallmentPaymentMode = "single" | "multi" | "settle_all";

export interface InstallmentLike {
  id?: string;
  name?: string;
  amount: number;
  total_periods: number;
  paid_periods: number;
  due_day: number;
  next_due_date: string | null;
  status: string;
  include_in_daily_limit?: boolean;
}

export interface InstallmentOverview {
  remainingPeriods: number;
  remainingAmount: number;
  progressPercent: number;
  estimatedEndDate: string | null;
  daysUntilDue: number | null;
  status: InstallmentStatus;
}

export interface InstallmentPaymentPlan {
  periodsCount: number;
  expectedAmount: number;
  actualAmount: number;
  paidPeriods: number;
  remainingPeriods: number;
  nextDueDate: string | null;
  status: "active" | "completed";
}

function parseISODate(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error("Ngày phải có định dạng YYYY-MM-DD.");
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    throw new Error("Ngày không tồn tại trong lịch.");
  }
  return { year, month, day };
}

function formatISODate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function computeNextDueDate(
  dueDay: number,
  fromDate: string,
  periodsToAdd: number
): string {
  const anchor = Math.max(1, Math.min(31, Math.trunc(Number(dueDay) || 1)));
  const periods = Math.trunc(Number(periodsToAdd));
  if (!Number.isFinite(periods) || periods < 0) {
    throw new Error("Số kỳ cộng thêm không hợp lệ.");
  }
  const { year, month } = parseISODate(fromDate);
  const target = new Date(Date.UTC(year, month - 1 + periods, 1));
  const targetYear = target.getUTCFullYear();
  const targetMonth = target.getUTCMonth() + 1;
  const targetDay = Math.min(anchor, daysInMonth(targetYear, targetMonth));
  return formatISODate(targetYear, targetMonth, targetDay);
}

function diffDays(from: string, to: string): number {
  const fromDate = parseISODate(from);
  const toDate = parseISODate(to);
  return Math.round(
    (Date.UTC(toDate.year, toDate.month - 1, toDate.day) -
      Date.UTC(fromDate.year, fromDate.month - 1, fromDate.day)) /
      86_400_000
  );
}

export function getInstallmentOverview(
  installment: InstallmentLike,
  todayISO = getTodayInHoChiMinh()
): InstallmentOverview {
  const totalPeriods = Math.max(0, Math.trunc(Number(installment.total_periods) || 0));
  const paidPeriods = Math.max(0, Math.min(totalPeriods, Math.trunc(Number(installment.paid_periods) || 0)));
  const remainingPeriods = Math.max(0, totalPeriods - paidPeriods);
  const remainingAmount = remainingPeriods * Math.max(0, Math.round(Number(installment.amount) || 0));
  const progressPercent = totalPeriods > 0 ? Math.round((paidPeriods / totalPeriods) * 100) : 0;
  const complete = installment.status === "completed" || remainingPeriods === 0;
  const daysUntilDue =
    !complete && installment.next_due_date
      ? diffDays(todayISO, installment.next_due_date)
      : null;
  const status: InstallmentStatus = complete
    ? "completed"
    : daysUntilDue !== null && daysUntilDue < 0
      ? "overdue"
      : daysUntilDue !== null && daysUntilDue <= 3
        ? "due_soon"
        : "upcoming";
  const estimatedEndDate =
    !complete && installment.next_due_date
      ? computeNextDueDate(installment.due_day, installment.next_due_date, remainingPeriods - 1)
      : installment.next_due_date;

  return {
    remainingPeriods,
    remainingAmount,
    progressPercent,
    estimatedEndDate,
    daysUntilDue,
    status,
  };
}

export function planInstallmentPayment(
  installment: InstallmentLike,
  mode: InstallmentPaymentMode,
  periodsCount = 1,
  actualAmount?: number
): InstallmentPaymentPlan {
  if (installment.status !== "active") {
    throw new Error("Khoản góp đã hoàn tất.");
  }
  const totalPeriods = Math.max(0, Math.trunc(Number(installment.total_periods) || 0));
  const paidPeriods = Math.max(0, Math.min(totalPeriods, Math.trunc(Number(installment.paid_periods) || 0)));
  const remainingPeriods = totalPeriods - paidPeriods;
  const count =
    mode === "settle_all"
      ? remainingPeriods
      : mode === "single"
        ? 1
        : Math.trunc(Number(periodsCount));
  if (count < 1 || count > remainingPeriods) {
    throw new Error("Số kỳ thanh toán vượt quá số kỳ còn lại.");
  }

  const expectedAmount = Math.round(Number(installment.amount)) * count;
  const actual = actualAmount === undefined ? expectedAmount : Math.round(actualAmount);
  if (!Number.isFinite(actual) || actual <= 0) {
    throw new Error("Số tiền thực trả phải lớn hơn 0.");
  }

  const paidAfter = paidPeriods + count;
  const nextDueDate =
    paidAfter >= totalPeriods || mode === "settle_all" || !installment.next_due_date
      ? null
      : computeNextDueDate(installment.due_day, installment.next_due_date, count);

  return {
    periodsCount: count,
    expectedAmount,
    actualAmount: actual,
    paidPeriods: paidAfter,
    remainingPeriods: totalPeriods - paidAfter,
    nextDueDate,
    status: paidAfter >= totalPeriods ? "completed" : "active",
  };
}

export function sumInstallmentsDueInMonth(
  installments: InstallmentLike[],
  yearMonth: string
): number {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error("Tháng phải có định dạng YYYY-MM.");
  }
  return installments.reduce((sum, item) => {
    if (
      item.status !== "active" ||
      item.include_in_daily_limit !== true ||
      !item.next_due_date?.startsWith(`${yearMonth}-`)
    ) {
      return sum;
    }
    return sum + Math.max(0, Math.round(Number(item.amount) || 0));
  }, 0);
}

export function sumInstallmentsDueByDate(
  installments: InstallmentLike[],
  throughISODate: string
): number {
  parseISODate(throughISODate);
  return installments.reduce((sum, item) => {
    if (
      item.status !== "active" ||
      item.include_in_daily_limit !== true ||
      !item.next_due_date ||
      item.next_due_date > throughISODate
    ) {
      return sum;
    }
    return sum + Math.max(0, Math.round(Number(item.amount) || 0));
  }, 0);
}
