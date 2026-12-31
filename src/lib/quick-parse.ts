import type { BillingCycle, ItemType } from "@/types/database";
import {
  daysInMonth,
  formatISODate,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";

export interface QuickParsedItem {
  raw: string;
  name: string;
  amount: number | null;
  item_type: ItemType;
  billing_cycle: BillingCycle;
  custom_interval_days: number | null;
  next_due_date: string;
  anchor_day: number;
  split_count: number;
  category: string;
  remind_before_days: number;
  hasAmount: boolean;
  hasDate: boolean;
  hasCycle: boolean;
  hasSplit: boolean;
  isTrial: boolean;
}

function addDays(baseIso: string, deltaDays: number): string {
  const { year, month, day } = parseISODate(baseIso);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatISODate(
    utc.getUTCFullYear(),
    utc.getUTCMonth() + 1,
    utc.getUTCDate()
  );
}

function addMonthsClamp(baseIso: string, monthsToAdd: number): string {
  const { year, month, day } = parseISODate(baseIso);
  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const clampedDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return formatISODate(targetYear, targetMonth, clampedDay);
}

function nextOccurrenceOfDayOfMonth(dayOfMonth: number, todayIso: string): string {
  const { year, month, day } = parseISODate(todayIso);
  const safeDay = Math.min(31, Math.max(1, dayOfMonth));
  if (safeDay >= day) {
    return formatISODate(year, month, Math.min(safeDay, daysInMonth(year, month)));
  }
  const nextMonthTotal = year * 12 + month;
  const nextYear = Math.floor(nextMonthTotal / 12);
  const nextMonth = (nextMonthTotal % 12) + 1;
  return formatISODate(
    nextYear,
    nextMonth,
    Math.min(safeDay, daysInMonth(nextYear, nextMonth))
  );
}

function inferCategoryAndType(
  cleanedName: string,
  isTrial: boolean
): { category: string; itemType: ItemType } {
  const lower = cleanedName.toLowerCase();

  if (isTrial) {
    if (/(chatgpt|gemini|claude|cursor|copilot|ai|capcut|canva|adobe|notion)/.test(lower)) {
      return { category: "AI & Công cụ", itemType: "trial" };
    }
    if (/(netflix|youtube|spotify|apple\s*music|fpt\s*play|vieon)/.test(lower)) {
      return { category: "Giải trí", itemType: "trial" };
    }
    return { category: "Dùng thử", itemType: "trial" };
  }

  if (/(phòng|phong|trọ|tro|điện|dien|nước|nuoc|nhà|nha|rác|rac|chung\s*cư)/.test(lower)) {
    return { category: "Nhà ở", itemType: "fixed_bill" };
  }
  if (/(4g|5g|wifi|internet|mạng|mang|viettel|vina|mobi|sim|data)/.test(lower)) {
    return { category: "Viễn thông", itemType: "fixed_bill" };
  }
  if (/(gửi\s*xe|gui\s*xe|xe\s*máy|thuê\s*pin|thue\s*pin|xăng|ve\s*thang|vé\s*tháng)/.test(lower)) {
    return { category: "Di chuyển", itemType: "fixed_bill" };
  }
  if (/(netflix|youtube|spotify|apple\s*music|vieon|fpt\s*play|disney|game|steam)/.test(lower)) {
    return { category: "Giải trí", itemType: "subscription" };
  }
  if (/(chatgpt|gemini|claude|cursor|copilot|capcut|canva|adobe|notion|office|microsoft)/.test(lower)) {
    return { category: "AI & Công cụ", itemType: "subscription" };
  }
  if (/(icloud|google\s*one|drive|dropbox|onedrive|hosting|domain)/.test(lower)) {
    return { category: "Lưu trữ", itemType: "subscription" };
  }
  if (/(gym|thể\s*dục|bảo\s*hiểm|bao\s*hiem|học\s*phí|hoc\s*phi|tiếng\s*anh)/.test(lower)) {
    return { category: "Học tập & Sức khỏe", itemType: "fixed_bill" };
  }

  return { category: "Khác", itemType: "fixed_bill" };
}

function capitalizeFirstVietnamese(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const [first, ...rest] = Array.from(trimmed);
  return first.toLocaleUpperCase("vi-VN") + rest.join("");
}

/**
 * Phân tích câu nhập tiếng Việt tự nhiên thành dữ liệu form khoản chi TingVí.
 * Hỗ trợ: số tiền (90k, 90.000, 1tr5, 1.5tr, 3 triệu, 2m, 59000đ),
 * chu kỳ/trial (trial 7 ngày, hàng tháng, hàng năm, 6 tháng, theo quý),
 * ngày (ngày 12, mùng 5, hôm nay, ngày mai, 15/02), và chia nhóm (chia 2, chia 4 người, /3).
 */
export function parseQuickAddText(
  rawText: string,
  referenceDate?: string | Date
): QuickParsedItem {
  const todayIso =
    typeof referenceDate === "string"
      ? referenceDate
      : getTodayInHoChiMinh(referenceDate ?? new Date());
  const todayParts = parseISODate(todayIso);

  let working = ` ${rawText.trim()} `;

  let isTrial = false;
  let amount: number | null = null;
  let hasAmount = false;
  let splitCount = 1;
  let hasSplit = false;
  let billingCycle: BillingCycle = "monthly";
  let customIntervalDays: number | null = null;
  let hasCycle = false;
  let nextDueDate = todayIso;
  let anchorDay = todayParts.day;
  let hasDate = false;

  // 1. Nhận diện từ khóa gói Dùng thử (Trial) — dùng biên khoảng trắng để hỗ trợ đầy đủ dấu tiếng Việt
  const trialRegex =
    /(?:^|\s)(free\s+trial|dùng\s+thử|dung\s+thu|trial|free)(?=\s|$|[,.])/i;
  if (trialRegex.test(working)) {
    isTrial = true;
    working = working.replace(
      /(?:^|\s)(free\s+trial|dùng\s+thử|dung\s+thu|trial|free)(?=\s|$|[,.])/gi,
      " "
    );
  }

  // 2. Nhận diện ngày dạng DD/MM hoặc DD/MM/YYYY (trước khi quét "/3" chia người)
  const slashDateMatch =
    /(?:^|\s)(?:ngày\s+|ngay\s+|hạn\s+|han\s+)?(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?(?=\s|$|[,.])/i.exec(
      working
    );
  if (slashDateMatch) {
    const d = Number(slashDateMatch[1]);
    const m = Number(slashDateMatch[2]);
    const rawY = slashDateMatch[3];
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      let targetYear = todayParts.year;
      if (rawY) {
        targetYear = rawY.length === 2 ? 2000 + Number(rawY) : Number(rawY);
      } else {
        const candidateThisYear = formatISODate(
          todayParts.year,
          m,
          Math.min(d, daysInMonth(todayParts.year, m))
        );
        if (candidateThisYear < todayIso) {
          targetYear = todayParts.year + 1;
        }
      }
      const clampedDay = Math.min(d, daysInMonth(targetYear, m));
      nextDueDate = formatISODate(targetYear, m, clampedDay);
      anchorDay = d;
      hasDate = true;
      working = working.replace(slashDateMatch[0], " ");
    }
  }

  // 3. Nhận diện chia nhóm: "chia 2", "chia 4 người", "/3"
  const splitPhraseMatch =
    /(?:^|\s)chia\s+(\d{1,2})(?:\s*(?:người|nguoi|bạn|ban|slot|phần|phan))?(?=\s|$|[,.])/i.exec(
      working
    ) ||
    /(?:^|\s)\/\s*(\d{1,2})(?:\s*(?:người|nguoi))?(?=\s|$|[,.])/i.exec(working);
  if (splitPhraseMatch) {
    const parsedSplit = Number(splitPhraseMatch[1]);
    if (Number.isInteger(parsedSplit) && parsedSplit >= 1 && parsedSplit <= 50) {
      splitCount = parsedSplit;
      hasSplit = true;
      working = working.replace(splitPhraseMatch[0], " ");
    }
  }

  // 4. Nhận diện ngày tương đối & ngày trong tháng: "hôm nay", "ngày mai", "mùng 5", "ngày 12"
  if (!hasDate) {
    if (/\b(hôm\s+nay|hom\s+nay)\b/i.test(working)) {
      nextDueDate = todayIso;
      anchorDay = todayParts.day;
      hasDate = true;
      working = working.replace(/\b(hôm\s+nay|hom\s+nay)\b/gi, " ");
    } else if (/\b(ngày\s+mai|ngay\s+mai)\b/i.test(working)) {
      nextDueDate = addDays(todayIso, 1);
      anchorDay = parseISODate(nextDueDate).day;
      hasDate = true;
      working = working.replace(/\b(ngày\s+mai|ngay\s+mai)\b/gi, " ");
    } else {
      const dayOfMonthMatch =
        /\b(?:mùng|mung|ngày|ngay)\s+(\d{1,2})\b/i.exec(working);
      if (dayOfMonthMatch) {
        const d = Number(dayOfMonthMatch[1]);
        if (d >= 1 && d <= 31) {
          nextDueDate = nextOccurrenceOfDayOfMonth(d, todayIso);
          anchorDay = d;
          hasDate = true;
          working = working.replace(dayOfMonthMatch[0], " ");
        }
      }
    }
  }

  // 5. Thời lượng dùng thử (vd: "Trial CapCut 7 ngày", "Dùng thử 14 ngày", "Trial 1 tháng")
  if (isTrial && !hasDate) {
    const trialDaysMatch = /\b(\d{1,3})\s*(?:ngày|ngay)\b/i.exec(working);
    const trialWeeksMatch = /\b(\d{1,2})\s*(?:tuần|tuan)\b/i.exec(working);
    const trialMonthsMatch = /\b(\d{1,2})\s*(?:tháng|thang)\b/i.exec(working);

    if (trialDaysMatch) {
      const days = Number(trialDaysMatch[1]);
      if (days >= 1 && days <= 365) {
        nextDueDate = addDays(todayIso, days);
        anchorDay = parseISODate(nextDueDate).day;
        hasDate = true;
        working = working.replace(trialDaysMatch[0], " ");
      }
    } else if (trialWeeksMatch) {
      const weeks = Number(trialWeeksMatch[1]);
      if (weeks >= 1 && weeks <= 52) {
        nextDueDate = addDays(todayIso, weeks * 7);
        anchorDay = parseISODate(nextDueDate).day;
        hasDate = true;
        working = working.replace(trialWeeksMatch[0], " ");
      }
    } else if (trialMonthsMatch) {
      const months = Number(trialMonthsMatch[1]);
      if (months >= 1 && months <= 24) {
        nextDueDate = addMonthsClamp(todayIso, months);
        anchorDay = parseISODate(nextDueDate).day;
        hasDate = true;
        working = working.replace(trialMonthsMatch[0], " ");
      }
    }
  }

  // 6. Chu kỳ thanh toán (dùng biên khoảng trắng chuẩn Unicode tiếng Việt)
  const cycleMatchers: Array<{
    regex: RegExp;
    cycle: BillingCycle;
    customDays?: number;
  }> = [
    {
      regex:
        /(?:^|\s)(?:hàng\s+năm|hang\s+nam|mỗi\s+năm|moi\s+nam|theo\s+năm|theo\s+nam|1\s+năm|1\s+nam)(?=\s|$|[,.])/i,
      cycle: "yearly",
    },
    {
      regex:
        /(?:^|\s)(?:6\s+tháng|6\s+thang|nửa\s+năm|nua\s+nam)(?=\s|$|[,.])/i,
      cycle: "custom_days",
      customDays: 180,
    },
    {
      regex:
        /(?:^|\s)(?:theo\s+quý|theo\s+quy|hàng\s+quý|hang\s+quy|mỗi\s+quý|moi\s+quy|3\s+tháng|3\s+thang)(?=\s|$|[,.])/i,
      cycle: "quarterly",
    },
    {
      regex:
        /(?:^|\s)(?:hàng\s+tuần|hang\s+tuan|mỗi\s+tuần|moi\s+tuan|theo\s+tuần|theo\s+tuan)(?=\s|$|[,.])/i,
      cycle: "weekly",
    },
    {
      regex:
        /(?:^|\s)(?:hàng\s+tháng|hang\s+thang|mỗi\s+tháng|moi\s+thang|theo\s+tháng|theo\s+thang|1\s+tháng|1\s+thang)(?=\s|$|[,.])/i,
      cycle: "monthly",
    },
  ];

  for (const matcher of cycleMatchers) {
    if (matcher.regex.test(working)) {
      billingCycle = matcher.cycle;
      customIntervalDays = matcher.customDays ?? null;
      hasCycle = true;
      working = working.replace(matcher.regex, " ");
      break;
    }
  }

  if (!hasCycle) {
    const customEveryDaysMatch = /\bmỗi\s+(\d{1,3})\s*(?:ngày|ngay)\b/i.exec(
      working
    );
    if (customEveryDaysMatch) {
      const days = Number(customEveryDaysMatch[1]);
      if (days >= 1 && days <= 3650) {
        billingCycle = "custom_days";
        customIntervalDays = days;
        hasCycle = true;
        working = working.replace(customEveryDaysMatch[0], " ");
      }
    }
  }

  // 7. Số tiền: 1tr5, 1.5tr, 3 triệu, 2m, 90k, 90.000, 59000đ
  const tryExtractAmount = () => {
    // 7a. Dạng "1tr5", "2tr25", "1m5"
    const shorthandMillion =
      /(?:^|\s)(\d+)\s*(?:tr|triệu|trieu|m)(\d{1,2})(?=\s|$|[,.])/i.exec(
        working
      );
    if (shorthandMillion) {
      const whole = Number(shorthandMillion[1]);
      const fracStr = shorthandMillion[2];
      const frac = Number(fracStr) / Math.pow(10, fracStr.length);
      amount = Math.round((whole + frac) * 1_000_000);
      hasAmount = true;
      working = working.replace(shorthandMillion[0], " ");
      return;
    }

    // 7b. Dạng "1.5tr", "3 triệu", "2m"
    const millionMatch =
      /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|m)(?:\s*đ|\s*d)?(?=\s|$|[,.])/i.exec(
        working
      );
    if (millionMatch) {
      const numeric = Number(millionMatch[1].replace(",", "."));
      if (Number.isFinite(numeric) && numeric >= 0) {
        amount = Math.round(numeric * 1_000_000);
        hasAmount = true;
        working = working.replace(millionMatch[0], " ");
        return;
      }
    }

    // 7c. Dạng "90k", "125.5k", "90 nghìn"
    const thousandMatch =
      /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan)(?:\s*đ|\s*d)?(?=\s|$|[,.])/i.exec(
        working
      );
    if (thousandMatch) {
      const numeric = Number(thousandMatch[1].replace(",", "."));
      if (Number.isFinite(numeric) && numeric >= 0) {
        amount = Math.round(numeric * 1_000);
        hasAmount = true;
        working = working.replace(thousandMatch[0], " ");
        return;
      }
    }

    // 7d. Dạng phân cách hàng nghìn: "90.000", "1.500.000đ", "90,000"
    const groupedNumberMatch =
      /(?:^|\s)(\d{1,3}(?:[.,]\d{3})+)(?:\s*(?:đ|d|vnd))?(?=\s|$|[,.])/i.exec(
        working
      );
    if (groupedNumberMatch) {
      const digitsOnly = groupedNumberMatch[1].replace(/[.,]/g, "");
      const numeric = Number(digitsOnly);
      if (Number.isFinite(numeric) && numeric >= 0) {
        amount = Math.round(numeric);
        hasAmount = true;
        working = working.replace(groupedNumberMatch[0], " ");
        return;
      }
    }

    // 7e. Số nguyên có đơn vị đ/vnd hoặc >= 1000 đứng riêng: "59000đ", "120000"
    const plainCurrencyMatch =
      /(?:^|\s)(\d+)\s*(?:đ|vnd)(?=\s|$|[,.])/i.exec(working) ||
      /(?:^|\s)(\d{4,})(?=\s|$|[,.])/i.exec(working);
    if (plainCurrencyMatch) {
      const numeric = Number(plainCurrencyMatch[1]);
      if (Number.isFinite(numeric) && numeric >= 0) {
        amount = Math.round(numeric);
        hasAmount = true;
        working = working.replace(plainCurrencyMatch[0], " ");
      }
    }
  };

  tryExtractAmount();

  // 8. Làm sạch tên khoản chi còn lại
  const cleanedName = working
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:\-/]+|[\s,.;:\-/]+$/g, "")
    .trim();

  const finalName = capitalizeFirstVietnamese(cleanedName) || "Khoản chi mới";
  const inferred = inferCategoryAndType(finalName, isTrial);

  return {
    raw: rawText,
    name: finalName,
    amount,
    item_type: inferred.itemType,
    billing_cycle: billingCycle,
    custom_interval_days: customIntervalDays,
    next_due_date: nextDueDate,
    anchor_day: anchorDay,
    split_count: splitCount,
    category: inferred.category,
    remind_before_days: isTrial ? 2 : 3,
    hasAmount,
    hasDate,
    hasCycle,
    hasSplit,
    isTrial,
  };
}
