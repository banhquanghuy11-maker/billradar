import type { TransactionType } from "@/types/database";

export interface ParsedQuickTx {
  type: TransactionType;
  amount: number | null;
  category: string;
  note: string;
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

interface AmountExtraction {
  amount: number | null;
  remainingText: string;
  hadPlusPrefix: boolean;
  hadMinusPrefix: boolean;
}

/**
 * Trích xuất số tiền tiếng Việt từ câu nhập tự nhiên:
 * - "40k", "35.5k", "50 nghìn", "50 ngàn"
 * - "2tr", "1tr5", "1.5tr", "2,5 triệu", "2m"
 * - "45000đ", "45.000đ", "45,000d", "45000"
 */
function extractAmount(raw: string): AmountExtraction {
  const patterns: Array<{
    regex: RegExp;
    parse: (m: RegExpMatchArray) => number | null;
  }> = [
    // 1tr5, 2tr25, +1tr5
    {
      regex: /(?:^|\s)([+-])?(\d+)\s*(?:tr|triệu|trieu)\s*(\d{1,2})(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const major = Number(m[2]);
        const fracStr = m[3];
        const frac =
          fracStr.length === 1 ? Number(fracStr) * 100_000 : Number(fracStr) * 10_000;
        const val = major * 1_000_000 + frac;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 1.5tr, 2tr, 2,5 triệu, 2m
    {
      regex: /(?:^|\s)([+-])?(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|m)(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const num = Number(m[2].replace(",", "."));
        const val = num * 1_000_000;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 40k, 35.5k, 50 nghìn, 50 ngàn
    {
      regex: /(?:^|\s)([+-])?(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan)(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const num = Number(m[2].replace(",", "."));
        const val = num * 1_000;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 45.000đ, 45,000d, 45000đ, 50000vnd
    {
      regex: /(?:^|\s)([+-])?(\d{1,3}(?:[.,]\d{3})+|\d{3,10})\s*(?:vnđ|vnd|đ|d)(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const digits = m[2].replace(/[.,]/g, "");
        const val = Number(digits);
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // Số phân cách hàng nghìn đứng độc lập: 45.000, 120,000
    {
      regex: /(?:^|\s)([+-])?(\d{1,3}(?:[.,]\d{3})+)(?=\s|$|[,.!?])/,
      parse: (m) => {
        const digits = m[2].replace(/[.,]/g, "");
        const val = Number(digits);
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // Số nguyên >= 1000 đứng độc lập: 40000, 150000
    {
      regex: /(?:^|\s)([+-])?(\d{4,10})(?=\s|$|[,.!?])/,
      parse: (m) => {
        const val = Number(m[2]);
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
  ];

  for (const { regex, parse } of patterns) {
    const match = raw.match(regex);
    if (match && match.index !== undefined) {
      const amount = parse(match);
      if (amount !== null) {
        const sign = match[1] ?? "";
        const before = raw.slice(0, match.index);
        const after = raw.slice(match.index + match[0].length);
        const remainingText = `${before} ${after}`.replace(/\s+/g, " ").trim();
        return {
          amount,
          remainingText,
          hadPlusPrefix: sign === "+",
          hadMinusPrefix: sign === "-",
        };
      }
    }
  }

  return {
    amount: null,
    remainingText: raw.trim(),
    hadPlusPrefix: raw.trim().startsWith("+"),
    hadMinusPrefix: raw.trim().startsWith("-"),
  };
}

const INCOME_KEYWORDS = [
  "luong",
  "thuong",
  "li xi",
  "duoc cho",
  "me cho",
  "ba cho",
  "bo cho",
  "lam them",
  "part time",
  "part-time",
  "freelance",
  "hoan tien",
  "hoc bong",
  "tien ve",
  "nhan tien",
  "ban do",
  "thu nhap",
  "tra no",
];

const EXPENSE_CATEGORY_RULES: Array<{ category: string; keywords: string[] }> = [
  {
    category: "snack",
    keywords: [
      "tra sua",
      "ca phe",
      "cafe",
      "coffee",
      "tra dao",
      "tra chanh",
      "sinh to",
      "nuoc ep",
      "banh trang",
      "an vat",
      "kem",
      "che ",
      "matcha",
      "highland",
      "phuc long",
      "katinat",
      "mixue",
      "tra da",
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
      "my ",
      "mi ",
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
      "sua tuoi",
      "banh cuon",
      "banh xeo",
    ],
  },
  {
    category: "transport",
    keywords: [
      "xang",
      "do xang",
      "grab",
      "xanh sm",
      "taxi",
      "xe buyt",
      "bus",
      "gui xe",
      "giu xe",
      "ve xe",
      "rua xe",
      "sua xe",
      "thay nhot",
      "cau duong",
      "ve tau",
      "ve may bay",
      "di chuyen",
      "gojek",
      "xe om",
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
    category: "home",
    keywords: [
      "phong tro",
      "tien phong",
      "tien nha",
      "tien dien",
      "tien nuoc",
      "wifi",
      "mang",
      "tien rac",
      "giat ui",
      "giat do",
      "bot giat",
      "noi that",
      "sua nha",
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

const INCOME_CATEGORY_RULES: Array<{ category: string; keywords: string[] }> = [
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
      "cong",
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
      "ba cho",
      "bo cho",
      "duoc cho",
      "trung",
    ],
  },
];

function matchesKeyword(normalizedText: string, keyword: string): boolean {
  const kw = keyword.trim();
  if (!kw) return false;
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Khớp theo ranh giới từ để tránh "pho" khớp nhầm vào "phong" (phòng trọ)
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(normalizedText);
}

function detectCategory(
  normalizedText: string,
  type: TransactionType
): string {
  if (type === "income") {
    for (const rule of INCOME_CATEGORY_RULES) {
      if (rule.keywords.some((kw) => matchesKeyword(normalizedText, kw))) {
        return rule.category;
      }
    }
    return "other_income";
  }

  for (const rule of EXPENSE_CATEGORY_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(normalizedText, kw))) {
      return rule.category;
    }
  }

  // Từ khóa ngắn đặc biệt "be" (xe Be) hoặc "an" (đi ăn)
  if (matchesKeyword(normalizedText, "be") || matchesKeyword(normalizedText, "xe")) {
    return "transport";
  }
  if (matchesKeyword(normalizedText, "an")) {
    return "food";
  }

  return "other";
}

/**
 * Phân tích câu nhập chi tiêu / thu nhập tiếng Việt 1 dòng trong 3 giây:
 * - "cơm tấm 40k" -> { type: "expense", amount: 40000, category: "food", note: "Cơm tấm" }
 * - "đổ xăng 50k" -> { type: "expense", amount: 50000, category: "transport", note: "Đổ xăng" }
 * - "trà sữa 35k" -> { type: "expense", amount: 35000, category: "snack", note: "Trà sữa" }
 * - "+500k lương" -> { type: "income", amount: 500000, category: "salary", note: "Lương" }
 * - "thu 2tr" -> { type: "income", amount: 2000000, category: "other_income", note: "" }
 */
export function parseQuickTransaction(rawInput: string): ParsedQuickTx {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      type: "expense",
      amount: null,
      category: "other",
      note: "",
    };
  }

  const normalizedFull = stripAccents(trimmed);
  const { amount, remainingText, hadPlusPrefix, hadMinusPrefix } =
    extractAmount(trimmed);

  // Xác định Thu hay Chi
  const startsWithThu = /^(?:\+\s*)?thu(?:\s|$)/i.test(normalizedFull);
  const startsWithChi = /^(?:-\s*)?chi(?:\s|$)/i.test(normalizedFull);
  const isBuyingGift = normalizedFull.includes("mua qua");
  const hasIncomeKeyword =
    !isBuyingGift &&
    INCOME_KEYWORDS.some((kw) => matchesKeyword(normalizedFull, kw));

  let type: TransactionType = "expense";
  if (hadPlusPrefix || startsWithThu) {
    type = "income";
  } else if (hadMinusPrefix || startsWithChi) {
    type = "expense";
  } else if (hasIncomeKeyword) {
    type = "income";
  }

  // Làm sạch phần ghi chú
  let cleanedNote = remainingText
    .replace(/^[+-]+\s*/, "")
    .replace(/^(?:thu|chi)\s+/i, "")
    .replace(/^(?:thu|chi)$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleanedNote.length > 120) {
    cleanedNote = cleanedNote.slice(0, 120).trim();
  }

  const category = detectCategory(stripAccents(cleanedNote || trimmed), type);

  return {
    type,
    amount,
    category,
    note: capitalizeFirst(cleanedNote),
  };
}
