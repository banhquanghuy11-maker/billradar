import type { TransactionType } from "@/types/database";
import { normalizeVietnameseVoiceText } from "@/src/lib/smart-expense-parser";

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

const DIGIT_WORDS: Record<string, number> = {
  khong: 0,
  mot: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  tu: 4,
  nam: 5,
  lam: 5,
  nham: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
};

const THOUSAND_UNIT_WORDS = new Set(["nghin", "ngan", "canh", "k"]);
const MILLION_UNIT_WORDS = new Set(["trieu", "tr", "cu"]);

/**
 * Phân tích cụm số chữ tiếng Việt (0..999) bắt đầu từ `startIdx`,
 * trả về `{ value, nextIdx }` nếu khớp (VD: "ba muoi lam" -> 35, "muoi lam" -> 15, "hai tram" -> 200, "hai lam" -> 25).
 */
function parseVietnameseSmallNumber(
  words: string[],
  startIdx: number
): { value: number; nextIdx: number; includesTram: boolean } | null {
  let i = startIdx;
  if (i >= words.length) return null;

  let total = 0;
  let matched = false;
  let includesTram = false;

  // 1. Hàng trăm: "[số] tram" hoặc đứng đầu "tram" (= 100)
  if (words[i] === "tram") {
    total += 100;
    i += 1;
    matched = true;
    includesTram = true;
  } else if (
    words[i] in DIGIT_WORDS &&
    words[i + 1] === "tram"
  ) {
    total += DIGIT_WORDS[words[i]] * 100;
    i += 2;
    matched = true;
    includesTram = true;
  }

  // Kiểm tra "tram ruoi" (VD: "tram ruoi" = 150, "hai tram ruoi" = 250)
  if (includesTram && words[i] === "ruoi") {
    return { value: total + 50, nextIdx: i + 1, includesTram: true };
  }

  // Bỏ qua "linh" / "le" (VD: "mot tram linh nam")
  if (includesTram && (words[i] === "linh" || words[i] === "le")) {
    i += 1;
  }

  // 2. Hàng chục & đơn vị
  if (i < words.length) {
    if (words[i] === "muoi") {
      // "muoi" (= 10) hoặc "muoi lam" (= 15)
      total += 10;
      i += 1;
      matched = true;
      if (i < words.length && words[i] in DIGIT_WORDS) {
        total += DIGIT_WORDS[words[i]];
        i += 1;
      }
    } else if (words[i] in DIGIT_WORDS) {
      const firstDigit = DIGIT_WORDS[words[i]];
      if (words[i + 1] === "muoi") {
        // "ba muoi", "ba muoi lam", "bon muoi"
        total += firstDigit * 10;
        i += 2;
        matched = true;
        if (i < words.length && words[i] in DIGIT_WORDS) {
          total += DIGIT_WORDS[words[i]];
          i += 1;
        }
      } else if (
        !includesTram &&
        firstDigit >= 2 &&
        words[i + 1] in DIGIT_WORDS &&
        (THOUSAND_UNIT_WORDS.has(words[i + 2] ?? "") ||
          words[i + 2] === "dong")
      ) {
        // Cách nói tắt phổ biến: "hai lam nghin" (= 25), "ba lam canh" (= 35)
        total += firstDigit * 10 + DIGIT_WORDS[words[i + 1]];
        i += 2;
        matched = true;
      } else {
        total += firstDigit;
        i += 1;
        matched = true;
      }
    }
  }

  if (!matched || total <= 0) return null;
  return { value: total, nextIdx: i, includesTram };
}

/**
 * Trích xuất số tiền bằng chữ tiếng Việt tự nhiên từ giọng nói:
 * - "trà sữa ba mươi lăm nghìn" -> 35_000
 * - "đổ xăng năm mươi cành" -> 50_000
 * - "mua áo trăm rưỡi" / "một trăm rưỡi" -> 150_000
 * - "lương hai triệu rưỡi" / "triệu rưỡi" -> 2_500_000 / 1_500_000
 * - "cơm tấm năm chục" -> 50_000
 */
function extractSpokenAmount(raw: string): AmountExtraction {
  const origWords = raw.trim().split(/\s+/).filter(Boolean);
  if (origWords.length === 0) {
    return {
      amount: null,
      remainingText: "",
      hadPlusPrefix: false,
      hadMinusPrefix: false,
    };
  }

  const normWords = origWords.map((w) =>
    stripAccents(w).replace(/^[.,!?;:()]+|[.,!?;:()]+$/g, "")
  );

  for (let start = 0; start < normWords.length; start += 1) {
    const w = normWords[start];

    // Case A: "triệu rưỡi" hoặc "triệu hai" đứng không cần chữ "một" phía trước
    if (MILLION_UNIT_WORDS.has(w)) {
      if (normWords[start + 1] === "ruoi") {
        const remaining = [
          ...origWords.slice(0, start),
          ...origWords.slice(start + 2),
        ].join(" ");
        return {
          amount: 1_500_000,
          remainingText: remaining.trim(),
          hadPlusPrefix: false,
          hadMinusPrefix: false,
        };
      }
      if (normWords[start + 1] in DIGIT_WORDS) {
        const frac = DIGIT_WORDS[normWords[start + 1]] * 100_000;
        const remaining = [
          ...origWords.slice(0, start),
          ...origWords.slice(start + 2),
        ].join(" ");
        return {
          amount: 1_000_000 + frac,
          remainingText: remaining.trim(),
          hadPlusPrefix: false,
          hadMinusPrefix: false,
        };
      }
    }

    const num = parseVietnameseSmallNumber(normWords, start);
    if (!num) continue;

    let endIdx = num.nextIdx;
    const nextWord = normWords[endIdx] ?? "";

    // Case B: "<số> triệu [rưỡi | hai | năm trăm]"
    if (MILLION_UNIT_WORDS.has(nextWord)) {
      let amount = num.value * 1_000_000;
      endIdx += 1;

      if (normWords[endIdx] === "ruoi") {
        amount += 500_000;
        endIdx += 1;
      } else {
        const tail = parseVietnameseSmallNumber(normWords, endIdx);
        if (tail) {
          if (tail.includesTram) {
            amount += tail.value * 1_000;
            endIdx = tail.nextIdx;
            if (THOUSAND_UNIT_WORDS.has(normWords[endIdx] ?? "")) {
              endIdx += 1;
            }
          } else if (tail.value < 10) {
            amount += tail.value * 100_000;
            endIdx = tail.nextIdx;
          }
        }
      }

      const remaining = [
        ...origWords.slice(0, start),
        ...origWords.slice(endIdx),
      ].join(" ");
      return {
        amount,
        remainingText: remaining.trim(),
        hadPlusPrefix: false,
        hadMinusPrefix: false,
      };
    }

    // Case C: "<số> nghìn / ngàn / cành / k [rưỡi]"
    if (THOUSAND_UNIT_WORDS.has(nextWord)) {
      let amount = num.value * 1_000;
      endIdx += 1;
      if (normWords[endIdx] === "ruoi") {
        amount += 500;
        endIdx += 1;
      }
      if (normWords[endIdx] === "dong") {
        endIdx += 1;
      }
      const remaining = [
        ...origWords.slice(0, start),
        ...origWords.slice(endIdx),
      ].join(" ");
      return {
        amount,
        remainingText: remaining.trim(),
        hadPlusPrefix: false,
        hadMinusPrefix: false,
      };
    }

    // Case D: "<số> chục [nghìn/ngàn/cành]" (VD: "năm chục" = 50_000)
    if (nextWord === "chuc" && num.value >= 1 && num.value <= 99) {
      endIdx += 1;
      if (THOUSAND_UNIT_WORDS.has(normWords[endIdx] ?? "")) {
        endIdx += 1;
      }
      const remaining = [
        ...origWords.slice(0, start),
        ...origWords.slice(endIdx),
      ].join(" ");
      return {
        amount: num.value * 10_000,
        remainingText: remaining.trim(),
        hadPlusPrefix: false,
        hadMinusPrefix: false,
      };
    }

    // Case E: "trăm rưỡi" / "một trăm rưỡi" / "hai trăm" (ngầm hiểu nghìn đồng trong giao tiếp VN)
    if (num.includesTram) {
      if (THOUSAND_UNIT_WORDS.has(normWords[endIdx] ?? "")) {
        endIdx += 1;
      }
      if (normWords[endIdx] === "dong") {
        endIdx += 1;
      }
      const remaining = [
        ...origWords.slice(0, start),
        ...origWords.slice(endIdx),
      ].join(" ");
      return {
        amount: num.value * 1_000,
        remainingText: remaining.trim(),
        hadPlusPrefix: false,
        hadMinusPrefix: false,
      };
    }
  }

  return {
    amount: null,
    remainingText: raw.trim(),
    hadPlusPrefix: raw.trim().startsWith("+"),
    hadMinusPrefix: raw.trim().startsWith("-"),
  };
}

/**
 * Trích xuất số tiền tiếng Việt từ câu nhập tự nhiên & giọng nói:
 * - "40k", "35.5k", "35 nghìn", "50 ngàn", "50 cành", "5 chục"
 * - "2tr", "1tr5", "1.5tr", "2,5 triệu", "2 triệu rưỡi", "2m"
 * - "45000đ", "45.000đ", "45,000d", "45000"
 * - Số chữ từ giọng nói: "ba mươi lăm nghìn", "năm mươi cành", "trăm rưỡi", "hai triệu rưỡi"
 */
function extractAmount(raw: string): AmountExtraction {
  const patterns: Array<{
    regex: RegExp;
    parse: (m: RegExpMatchArray) => number | null;
  }> = [
    // "2 triệu rưỡi", "1 tr rưỡi"
    {
      regex:
        /(?:^|\s)([+-])?(\d+)\s*(?:tr|triệu|trieu)\s*(?:rưỡi|ruoi)(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const major = Number(m[2]);
        const val = major * 1_000_000 + 500_000;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 1tr5, 2tr25, +1tr5
    {
      regex:
        /(?:^|\s)([+-])?(\d+)\s*(?:tr|triệu|trieu)\s*(\d{1,2})(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const major = Number(m[2]);
        const fracStr = m[3];
        const frac =
          fracStr.length === 1
            ? Number(fracStr) * 100_000
            : Number(fracStr) * 10_000;
        const val = major * 1_000_000 + frac;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 1.5tr, 2tr, 2,5 triệu, 2m
    {
      regex:
        /(?:^|\s)([+-])?(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|m)(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const num = Number(m[2].replace(",", "."));
        const val = num * 1_000_000;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 40k, 35.5k, 50 nghìn, 50 ngàn, 50 cành
    {
      regex:
        /(?:^|\s)([+-])?(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan|cành|canh)(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const num = Number(m[2].replace(",", "."));
        const val = num * 1_000;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // "5 chục", "3 chục nghìn"
    {
      regex:
        /(?:^|\s)([+-])?(\d{1,2})\s*(?:chục|chuc)(?:\s*(?:nghìn|nghin|ngàn|ngan|cành|canh|k))?(?=\s|$|[,.!?])/i,
      parse: (m) => {
        const num = Number(m[2]);
        const val = num * 10_000;
        return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
      },
    },
    // 45.000đ, 45,000d, 45000đ, 50000vnd, 45000 đồng
    {
      regex:
        /(?:^|\s)([+-])?(\d{1,3}(?:[.,]\d{3})+|\d{3,10})\s*(?:vnđ|vnd|đồng|dong|đ|d)(?=\s|$|[,.!?])/i,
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

  // Fallback: thử phân tích số bằng chữ tiếng Việt từ giọng nói
  return extractSpokenAmount(raw);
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
      "che",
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
      "my",
      "mi",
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

  if (
    matchesKeyword(normalizedText, "be") ||
    matchesKeyword(normalizedText, "xe")
  ) {
    return "transport";
  }
  if (matchesKeyword(normalizedText, "an")) {
    return "food";
  }

  return "other";
}

/**
 * Phân tích câu nhập chi tiêu / thu nhập tiếng Việt 1 dòng & giọng nói trong 3 giây.
 */
export function parseQuickTransaction(rawInput: string): ParsedQuickTx {
  const trimmed = normalizeVietnameseVoiceText(rawInput);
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
