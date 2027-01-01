import type { TransactionType } from "@/types/database";
import { getTxCategoryMeta } from "@/src/lib/wallets";

export interface SmartParsedItem {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
}

function stripAccents(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function capitalizeFirst(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

interface AmountToken {
  start: number;
  end: number;
  amount: number;
  sign: "+" | "-" | "";
}

/**
 * Quét toàn bộ cụm số tiền tiếng Việt (gồm tiền lóng) theo thứ tự từ trái sang phải:
 * - "1tr2", "1tr5", "2 triệu 5", "1 triệu rưỡi" -> 1_200_000, 1_500_000, 2_500_000
 * - "1,5tr", "1.5tr", "2 triệu", "3 củ", "2m"
 * - "2 xị", "1.5 xị", "3 lít" (1 xị = 1 lít = 100.000đ)
 * - "5 chục", "3 chục nghìn" (1 chục = 10.000đ)
 * - "35k", "60 nghìn", "25 cành", "40 ngàn"
 * - "50.000đ", "50,000d", "50000đ", "50000" (số >= 1.000)
 * Lưu ý: KHÔNG nhận nhầm "4g", "5g", "24h" là số tiền.
 */
function findAllAmountTokens(raw: string): AmountToken[] {
  const tokenRegex = new RegExp(
    [
      // 1. Triệu rưỡi: 1tr rưỡi, 2 triệu rưỡi
      String.raw`(?<![\p{L}\d])([+-])?(\d+)\s*(?:tr|triệu|trieu|củ|cu)\s*(?:rưỡi|ruoi)(?![\p{L}\d])`,
      // 2. Triệu + lẻ 1-2 số: 1tr2, 1tr5, 2tr25, 1 triệu 5
      String.raw`(?<![\p{L}\d])([+-])?(\d+)\s*(?:tr|triệu|trieu|củ|cu)\s*(\d{1,2})(?![\p{L}\d])`,
      // 3. Triệu / củ / m thập phân hoặc nguyên: 1,5tr, 1.5tr, 2 triệu, 5 củ
      String.raw`(?<![\p{L}\d])([+-])?(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|củ|cu|m)(?![\p{L}\d])`,
      // 4. Xị / Lít (100.000đ): 2 xị, 1,5 lít, 1 xị rưỡi
      String.raw`(?<![\p{L}\d])([+-])?(\d+(?:[.,]\d+)?)\s*(?:xị|xi|lít|lit)(?:\s*(rưỡi|ruoi))?(?![\p{L}\d])`,
      // 5. Chục (10.000đ): 5 chục, 3 chục nghìn
      String.raw`(?<![\p{L}\d])([+-])?(\d{1,2})\s*(?:chục|chuc)(?:\s*(?:nghìn|nghin|ngàn|ngan|cành|canh|k))?(?![\p{L}\d])`,
      // 6. Nghìn / Ngàn / Cành / k: 35k, 60 nghìn, 25 cành, 15.5k
      String.raw`(?<![\p{L}\d])([+-])?(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan|cành|canh)(?![\p{L}\d])`,
      // 7. Số tiền kèm đơn vị đ / đồng / vnd: 50.000đ, 50000d, 120000 đồng
      String.raw`(?<![\p{L}\d])([+-])?(\d{1,3}(?:[.,]\d{3})+|\d{3,10})\s*(?:vnđ|vnd|đồng|dong|đ|d)(?![\p{L}\d])`,
      // 8. Số phân cách hàng nghìn đứng độc lập: 50.000, 1.200.000
      String.raw`(?<![\p{L}\d])([+-])?(\d{1,3}(?:[.,]\d{3})+)(?![\p{L}\d])`,
      // 9. Số nguyên >= 4 chữ số đứng độc lập: 50000, 120000
      String.raw`(?<![\p{L}\d])([+-])?(\d{4,10})(?![\p{L}\d])`,
    ].join("|"),
    "giu"
  );

  const tokens: AmountToken[] = [];
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(raw)) !== null) {
    let amount: number | null = null;
    let sign: "+" | "-" | "" = "";

    if (match[2] !== undefined) {
      // Nhóm 1: X triệu rưỡi
      sign = (match[1] as "+" | "-") || "";
      amount = Number(match[2]) * 1_000_000 + 500_000;
    } else if (match[4] !== undefined && match[5] !== undefined) {
      // Nhóm 2: 1tr2 / 1tr25
      sign = (match[3] as "+" | "-") || "";
      const major = Number(match[4]);
      const fracStr = match[5];
      const frac =
        fracStr.length === 1
          ? Number(fracStr) * 100_000
          : Number(fracStr) * 10_000;
      amount = major * 1_000_000 + frac;
    } else if (match[7] !== undefined) {
      // Nhóm 3: 1.5tr / 2 củ
      sign = (match[6] as "+" | "-") || "";
      amount = Number(match[7].replace(",", ".")) * 1_000_000;
    } else if (match[9] !== undefined) {
      // Nhóm 4: 2 xị / 1 lít rưỡi
      sign = (match[8] as "+" | "-") || "";
      const base = Number(match[9].replace(",", ".")) * 100_000;
      const half = match[10] ? 50_000 : 0;
      amount = base + half;
    } else if (match[12] !== undefined) {
      // Nhóm 5: 5 chục
      sign = (match[11] as "+" | "-") || "";
      amount = Number(match[12]) * 10_000;
    } else if (match[14] !== undefined) {
      // Nhóm 6: 35k / 60 nghìn / 25 cành
      sign = (match[13] as "+" | "-") || "";
      amount = Number(match[14].replace(",", ".")) * 1_000;
    } else if (match[16] !== undefined) {
      // Nhóm 7: 50.000đ
      sign = (match[15] as "+" | "-") || "";
      amount = Number(match[16].replace(/[.,]/g, ""));
    } else if (match[18] !== undefined) {
      // Nhóm 8: 50.000
      sign = (match[17] as "+" | "-") || "";
      amount = Number(match[18].replace(/[.,]/g, ""));
    } else if (match[20] !== undefined) {
      // Nhóm 9: 50000
      sign = (match[19] as "+" | "-") || "";
      amount = Number(match[20]);
    }

    if (amount !== null && Number.isFinite(amount) && amount >= 1) {
      tokens.push({
        start: match.index,
        end: match.index + match[0].length,
        amount: Math.round(amount),
        sign,
      });
    }
  }

  return tokens;
}

const INCOME_KEYWORDS = [
  "nhan",
  "luong",
  "thuong",
  "li xi",
  "me cho",
  "me gui",
  "ba cho",
  "ba gui",
  "bo cho",
  "bo gui",
  "gia dinh cho",
  "gia dinh gui",
  "duoc cho",
  "lam them",
  "part time",
  "part-time",
  "freelance",
  "khach tra",
  "khach chuyen",
  "hoan tien",
  "hoc bong",
  "tien ve",
  "ban do",
  "thu nhap",
  "tra no",
];

const EXPENSE_RULES: Array<{ category: string; keywords: string[] }> = [
  {
    category: "snack",
    keywords: [
      "tra sua",
      "ca phe",
      "cafe",
      "coffee",
      "tra da",
      "tra dao",
      "tra chanh",
      "sinh to",
      "nuoc ep",
      "banh trang",
      "an vat",
      "kem",
      "che",
      "matcha",
      "highland",
      "phuc long",
      "katinat",
      "mixue",
      "nuoc ngot",
      "nuoc suoi",
      "sting",
      "snack",
      "banh ngot",
      "banh kem",
    ],
  },
  {
    category: "food",
    keywords: [
      "com",
      "pho",
      "bun",
      "hu tieu",
      "banh mi",
      "mi",
      "my",
      "xoi",
      "chao",
      "an sang",
      "an trua",
      "an toi",
      "lau",
      "nuong",
      "ga ran",
      "pizza",
      "sushi",
      "di an",
      "quan an",
      "di cho",
      "sieu thi",
      "do an",
      "thit",
      "rau",
      "trai cay",
      "hoa qua",
      "banh cuon",
      "banh xeo",
    ],
  },
  {
    category: "transport",
    keywords: [
      "xang",
      "do xang",
      "gui xe",
      "giu xe",
      "grab",
      "xanh sm",
      "taxi",
      "xe buyt",
      "bus",
      "ve xe",
      "rua xe",
      "sua xe",
      "thay nhot",
      "sac xe",
      "sac pin",
      "sac dien",
      "sac",
      "cau duong",
      "ve tau",
      "ve may bay",
      "di chuyen",
      "gojek",
      "xe om",
    ],
  },
  {
    category: "home",
    keywords: [
      "dien",
      "nuoc",
      "phong",
      "phong tro",
      "tien nha",
      "wifi",
      "4g",
      "5g",
      "internet",
      "mang",
      "cuoc",
      "tien rac",
      "giat ui",
      "giat do",
      "hoa don",
    ],
  },
  {
    category: "shopping",
    keywords: [
      "mua",
      "ao",
      "quan",
      "giay",
      "dep",
      "tui",
      "my pham",
      "skincare",
      "son",
      "shopee",
      "lazada",
      "tiktok",
      "tiki",
      "phu kien",
      "tai nghe",
      "op lung",
      "sach",
      "do dung",
      "qua tang",
      "mua qua",
      "sua tam",
      "dau goi",
    ],
  },
  {
    category: "entertainment",
    keywords: [
      "xem phim",
      "ve phim",
      "cgv",
      "lotte",
      "game",
      "nap game",
      "bi a",
      "bida",
      "karaoke",
      "di choi",
      "du lich",
      "concert",
      "netflix",
      "spotify",
      "youtube",
      "quan net",
    ],
  },
  {
    category: "health",
    keywords: [
      "thuoc",
      "kham",
      "benh vien",
      "nha khoa",
      "vitamin",
      "gym",
      "the thao",
      "cau long",
      "da bong",
      "ho boi",
      "cat toc",
      "spa",
      "y te",
    ],
  },
];

const INCOME_RULES: Array<{ category: string; keywords: string[] }> = [
  {
    category: "salary",
    keywords: [
      "luong",
      "lam them",
      "part time",
      "part-time",
      "freelance",
      "day them",
      "gia su",
      "thuc tap",
      "du an",
      "chay ship",
      "khach tra",
      "khach chuyen",
    ],
  },
  {
    category: "bonus",
    keywords: [
      "thuong",
      "qua",
      "li xi",
      "hoc bong",
      "me cho",
      "me gui",
      "ba cho",
      "ba gui",
      "bo cho",
      "bo gui",
      "gia dinh cho",
      "gia dinh gui",
      "duoc cho",
      "trung",
    ],
  },
];

function hasKeyword(normalized: string, kw: string): boolean {
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(normalized);
}

function cleanSegmentLabel(raw: string): string {
  return raw
    .replace(/^[\s,.;:/|•–—+-]+/, "")
    .replace(/[\s,.;:/|•–—]+$/, "")
    .replace(/^(?:và|va|với|voi|rồi|roi|thêm|them|cộng|cong)\s+/iu, "")
    .replace(/\s+(?:và|va|với|voi|rồi|roi|hết|het|mất|mat|tốn|ton|là|la)$/iu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function classifySingleSegment(
  rawLabel: string,
  amount: number,
  sign: "+" | "-" | "",
  index: number
): SmartParsedItem {
  const cleaned = cleanSegmentLabel(rawLabel);
  const normalized = stripAccents(cleaned);

  const startsWithThu = /^thu(?:\s|$)/.test(normalized);
  const startsWithChi = /^chi(?:\s|$)/.test(normalized);
  const isBuyingGift = normalized.includes("mua qua");
  const hasIncomeKw =
    !isBuyingGift && INCOME_KEYWORDS.some((kw) => hasKeyword(normalized, kw));

  let type: TransactionType = "expense";
  if (sign === "+" || startsWithThu) {
    type = "income";
  } else if (sign === "-" || startsWithChi) {
    type = "expense";
  } else if (hasIncomeKw) {
    type = "income";
  }

  let category = type === "income" ? "other_income" : "other";
  if (type === "income") {
    for (const rule of INCOME_RULES) {
      if (rule.keywords.some((kw) => hasKeyword(normalized, kw))) {
        category = rule.category;
        break;
      }
    }
  } else {
    for (const rule of EXPENSE_RULES) {
      if (rule.keywords.some((kw) => hasKeyword(normalized, kw))) {
        category = rule.category;
        break;
      }
    }
    if (category === "other") {
      if (hasKeyword(normalized, "xe") || hasKeyword(normalized, "be")) {
        category = "transport";
      } else if (hasKeyword(normalized, "an")) {
        category = "food";
      }
    }
  }

  const displayTitle =
    capitalizeFirst(
      cleaned
        .replace(/^(?:thu|chi)\s+/iu, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80)
    ) || getTxCategoryMeta(category, type).label;

  return {
    id: `smart-${index}-${amount}`,
    title: displayTitle,
    amount,
    type,
    category,
  };
}

/**
 * Bộ phân tích 1 dòng / giọng nói tiếng Việt thành NHIỀU khoản thu/chi độc lập (0đ AI).
 * Ví dụ:
 * - "cơm sườn 35k trà đá 5k gửi xe 5k" -> 3 khoản chi
 * - "đổ xăng 60 nghìn, cà phê 25 cành và mua đồ 120k" -> 3 khoản chi
 * - "nhận làm thêm 300k, mẹ gửi 1tr5" -> 2 khoản thu
 */
export function parseSmartInput(rawText: string): SmartParsedItem[] {
  const input = rawText.trim();
  if (!input) return [];

  const tokens = findAllAmountTokens(input);
  if (tokens.length === 0) return [];

  const firstPrefix = cleanSegmentLabel(input.slice(0, tokens[0].start));
  const amountFirstMode = firstPrefix.length === 0;

  const items: SmartParsedItem[] = [];

  if (amountFirstMode) {
    // Dạng "35k cơm sườn, 5k trà đá" hoặc "1tr2 tiền phòng"
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      const nextStart = i + 1 < tokens.length ? tokens[i + 1].start : input.length;
      const afterText = input.slice(tok.end, nextStart);
      items.push(classifySingleSegment(afterText, tok.amount, tok.sign, i));
    }
    return items;
  }

  // Dạng phổ biến: "[tên khoản 1] [tiền 1] [tên khoản 2] [tiền 2]..."
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const prevEnd = i === 0 ? 0 : tokens[i - 1].end;
    let label = input.slice(prevEnd, tok.start);

    // Nếu khoản cuối cùng có chữ mô tả sau số tiền mà trước số tiền bị trống
    if (i === tokens.length - 1 && !cleanSegmentLabel(label)) {
      const tail = input.slice(tok.end);
      if (cleanSegmentLabel(tail)) {
        label = tail;
      }
    }

    items.push(classifySingleSegment(label, tok.amount, tok.sign, i));
  }

  return items;
}
