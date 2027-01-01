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

const VN_DIGIT_MAP: Record<string, number> = {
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

function parseVnDigitOrNumber(token: string | undefined): number | null {
  if (!token) return null;
  const trimmed = token.trim();
  if (/^\d+(?:[.,]\d+)?$/.test(trimmed)) {
    const val = Number(trimmed.replace(",", "."));
    return Number.isFinite(val) ? val : null;
  }
  const key = stripAccents(trimmed);
  return key in VN_DIGIT_MAP ? VN_DIGIT_MAP[key] : null;
}

const LB = String.raw`(?<![\p{L}\d])`;
const RB = String.raw`(?![\p{L}\d])`;
const D1_9 =
  "(?:một|mot|hai|ba|bốn|bon|tư|tu|năm|nam|sáu|sau|bảy|bay|bẩy|tám|tam|chín|chin)";
const D2_9 =
  "(?:hai|ba|bốn|bon|tư|tu|năm|nam|sáu|sau|bảy|bay|bẩy|tám|tam|chín|chin)";
const ONES_AFTER_MUOI =
  "(?:mốt|mot|một|hai|ba|bốn|bon|tư|tu|năm|nam|lăm|lam|nhăm|nham|sáu|sau|bảy|bay|bẩy|tám|tam|chín|chin)";
const ONES_AFTER_TEEN =
  "(?:một|mot|hai|ba|bốn|bon|tư|tu|lăm|lam|nhăm|nham|sáu|sau|bảy|bay|bẩy|tám|tam|chín|chin)";
const SHORT_ONES = "(?:mốt|tư|lăm|lam|nhăm|nham)";
const K_UNIT = "(?:ca|ka|k|ngàn|ngan|nghìn|nghin|cành|canh)";
const TR_UNIT = "(?:củ|cu|triệu|trieu|tr)";
const XI_UNIT = "(?:xị|xi|lít|lit)";
const RUOI = "(?:rưỡi|ruoi)";

/**
 * Chuẩn hóa câu tiếng Việt nói từ Mic trước khi tách khoản:
 * - Gộp số bị tách khoảng trắng / dấu chấm phẩy thừa ("35 000" -> "35000")
 * - Chuyển cách đọc số tiếng Việt đời thường sang số chuẩn:
 *   "một trăm rưỡi"/"trăm rưỡi" -> "150k", "hai trăm rưỡi" -> "250k",
 *   "năm chục"/"5 chục" -> "50k", "ba chục" -> "30k", "hai chục" -> "20k",
 *   "ba lăm"/"ba mươi lăm" -> "35", "hai lăm"/"hai mươi lăm" -> "25",
 *   "mười lăm" -> "15", "một triệu rưỡi"/"triệu rưỡi" -> "1500k",
 *   "hai triệu rưỡi" -> "2500k"
 * - Chuẩn hóa đơn vị mic hay nghe nhầm: "35 ca" -> "35k", "25 nghìn" -> "25k",
 *   "2 củ" -> "2tr", "2 xị"/"2 lít" -> "200k"
 * - Xóa dấu chấm/phẩy cuối câu do mic tự thêm ("cơm 35k." -> "cơm 35k")
 */
export function normalizeVietnameseVoiceText(raw: string): string {
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return "";

  // 0. Xóa dấu câu cuối câu do mic tự thêm
  text = text.replace(/[.,!?;:]+\s*$/g, "").trim();

  // 1. Gộp số bị mic tách khoảng trắng hoặc dấu chấm/phẩy hàng nghìn
  // ("35.000", "35,000", "35. 000" -> "35000"; giữ nguyên số thập phân như "1,5tr", "15.5k")
  text = text.replace(
    /(?<![\p{L}\d])(\d{1,3})((?:(?:\s*\.\s*|,)\d{3})+)(?![\p{L}\d])/gu,
    (_m, head: string, tail: string) =>
      `${head}${tail.replace(/[\s.,]/g, "")}`
  );
  // ("35 000" -> "35000", "1 500 000" -> "1500000")
  text = text.replace(
    /(?<![\p{L}\d])(\d{1,3})((?:\s+\d{3})+)(?![\p{L}\d])/gu,
    (_m, head: string, tail: string) => `${head}${tail.replace(/\s+/g, "")}`
  );

  // 2. Chuyển cụm 2 chữ số tiếng Việt (11..99) sang số chuẩn
  // 2a. "<2..9> mươi <1..9>": "ba mươi lăm" -> "35", "hai mươi lăm" -> "25"
  text = text.replace(
    new RegExp(`${LB}(${D2_9})\\s+(?:mươi|muoi)\\s+(${ONES_AFTER_MUOI})${RB}`, "giu"),
    (m, tens: string, ones: string) => {
      const t = parseVnDigitOrNumber(tens);
      const o = parseVnDigitOrNumber(ones);
      return t !== null && o !== null ? String(t * 10 + o) : m;
    }
  );
  // 2b. "<2..9> mươi": "hai mươi" -> "20", "năm mươi" -> "50"
  text = text.replace(
    new RegExp(`${LB}(${D2_9})\\s+(?:mươi|muoi)${RB}`, "giu"),
    (m, tens: string) => {
      const t = parseVnDigitOrNumber(tens);
      return t !== null ? String(t * 10) : m;
    }
  );
  // 2c. "mười <1..9>": "mười lăm" -> "15", "mười hai" -> "12"
  text = text.replace(
    new RegExp(`${LB}(?:mười|muoi)\\s+(${ONES_AFTER_TEEN})${RB}`, "giu"),
    (m, ones: string) => {
      const o = parseVnDigitOrNumber(ones);
      return o !== null ? String(10 + o) : m;
    }
  );
  // 2d. "mười năm" khi đi cùng đơn vị tiền -> "15"
  text = text.replace(
    new RegExp(
      `${LB}(?:mười|muoi)\\s+(?:năm|nam)(?=\\s*(?:${K_UNIT}|${TR_UNIT}|chục|chuc)${RB})`,
      "giu"
    ),
    "15"
  );
  // 2e. Nói tắt không có chữ "mươi": "ba lăm" -> "35", "hai lăm" -> "25", "hai tư" -> "24"
  text = text.replace(
    new RegExp(`${LB}(${D2_9})\\s+(${SHORT_ONES})${RB}`, "giu"),
    (m, tens: string, ones: string) => {
      const t = parseVnDigitOrNumber(tens);
      const o = parseVnDigitOrNumber(ones);
      return t !== null && o !== null ? String(t * 10 + o) : m;
    }
  );
  // 2f. "mười" đứng trước đơn vị tiền ("mười nghìn", "mười triệu") -> "10"
  text = text.replace(
    new RegExp(
      `${LB}(?:mười|muoi)(?=\\s*(?:${K_UNIT}|${TR_UNIT}|chục|chuc|${XI_UNIT})${RB})`,
      "giu"
    ),
    "10"
  );

  // 3. Hàng triệu / củ (chạy trước hàng trăm để giữ đúng "hai triệu năm trăm")
  // 3a. "<số/chữ> triệu rưỡi": "một triệu rưỡi" -> "1500k", "hai triệu rưỡi" -> "2500k"
  text = text.replace(
    new RegExp(`${LB}(\\d+|${D1_9})\\s*${TR_UNIT}\\s*${RUOI}${RB}`, "giu"),
    (m, major: string) => {
      const n = parseVnDigitOrNumber(major);
      return n !== null ? `${Math.round(n * 1000 + 500)}k` : m;
    }
  );
  // 3b. "triệu rưỡi" / "củ rưỡi" đứng không có "một" phía trước -> "1500k"
  text = text.replace(
    new RegExp(`${LB}(?:triệu|trieu|củ|cu)\\s+${RUOI}${RB}`, "giu"),
    "1500k"
  );
  // 3c. "<số/chữ> triệu <1..9> trăm (nghìn/k/đồng)?": "hai triệu năm trăm" -> "2500k"
  text = text.replace(
    new RegExp(
      `${LB}(\\d+|${D1_9})\\s*${TR_UNIT}\\s+(\\d|${D1_9})\\s+(?:trăm|tram)(?:\\s*(?:${K_UNIT}|đồng|dong))?${RB}`,
      "giu"
    ),
    (m, major: string, hundreds: string) => {
      const maj = parseVnDigitOrNumber(major);
      const hun = parseVnDigitOrNumber(hundreds);
      return maj !== null && hun !== null
        ? `${Math.round(maj * 1000 + hun * 100)}k`
        : m;
    }
  );
  // 3d. "<số/chữ> triệu <1..9 chữ>": "một triệu hai" -> "1tr2", "hai triệu năm" -> "2tr5"
  text = text.replace(
    new RegExp(`${LB}(\\d+|${D1_9})\\s*${TR_UNIT}\\s+(${D1_9})${RB}`, "giu"),
    (m, major: string, frac: string) => {
      const maj = parseVnDigitOrNumber(major);
      const d = parseVnDigitOrNumber(frac);
      return maj !== null && d !== null ? `${maj}tr${d}` : m;
    }
  );
  // 3e. "triệu <1..9 chữ>" không có "một" phía trước: "triệu hai" -> "1tr2"
  text = text.replace(
    new RegExp(`${LB}(?:triệu|trieu|củ|cu)\\s+(${D1_9})${RB}`, "giu"),
    (m, frac: string) => {
      const d = parseVnDigitOrNumber(frac);
      return d !== null ? `1tr${d}` : m;
    }
  );
  // 3f. "<chữ 1..9> triệu/củ": "hai triệu" -> "2tr", "ba củ" -> "3tr"
  text = text.replace(
    new RegExp(`${LB}(${D1_9})\\s*${TR_UNIT}${RB}`, "giu"),
    (m, major: string) => {
      const n = parseVnDigitOrNumber(major);
      return n !== null ? `${n}tr` : m;
    }
  );
  // 3g. "(\d+) (củ|triệu|tr)" -> "$1tr"
  text = text.replace(
    new RegExp(`${LB}(\\d+(?:[.,]\\d+)?)\\s*${TR_UNIT}${RB}`, "giu"),
    "$1tr"
  );

  // 4. Hàng trăm (bỏ qua "phần trăm")
  // 4a. "(một/hai/...)? trăm rưỡi": "một trăm rưỡi" -> "150k", "trăm rưỡi" -> "150k", "hai trăm rưỡi" -> "250k"
  text = text.replace(
    new RegExp(
      `(?<!(?:phần|phan)\\s)${LB}(?:(\\d|${D1_9})\\s+)?(?:trăm|tram)\\s+${RUOI}(?:\\s*(?:${K_UNIT}|đồng|dong))?${RB}`,
      "giu"
    ),
    (_m, hundreds?: string) => {
      const h = hundreds ? (parseVnDigitOrNumber(hundreds) ?? 1) : 1;
      return `${Math.round(h * 100 + 50)}k`;
    }
  );
  // 4b. "(một/hai/...)? trăm linh/lẻ <1..9>": "một trăm linh năm nghìn" -> "105k"
  text = text.replace(
    new RegExp(
      `(?<!(?:phần|phan)\\s)${LB}(?:(\\d|${D1_9})\\s+)?(?:trăm|tram)\\s+(?:linh|lẻ|le)\\s+(\\d|${D1_9})(?:\\s*(?:${K_UNIT}|đồng|dong))?${RB}`,
      "giu"
    ),
    (m, hundreds: string | undefined, ones: string) => {
      const h = hundreds ? (parseVnDigitOrNumber(hundreds) ?? 1) : 1;
      const o = parseVnDigitOrNumber(ones);
      return o !== null ? `${Math.round(h * 100 + o)}k` : m;
    }
  );
  // 4c. "(một/hai/...)? trăm <2 chữ số hoặc X chục>": "một trăm 25 nghìn" -> "125k", "hai trăm năm chục" -> "250k"
  text = text.replace(
    new RegExp(
      `(?<!(?:phần|phan)\\s)${LB}(?:(\\d|${D1_9})\\s+)?(?:trăm|tram)\\s+(?:(\\d{2})|(\\d|${D1_9})\\s*(?:chục|chuc))(?:\\s*(?:${K_UNIT}|đồng|dong))?${RB}`,
      "giu"
    ),
    (
      m,
      hundreds: string | undefined,
      twoDigit: string | undefined,
      chucDigit: string | undefined
    ) => {
      const h = hundreds ? (parseVnDigitOrNumber(hundreds) ?? 1) : 1;
      if (twoDigit) {
        return `${Math.round(h * 100 + Number(twoDigit))}k`;
      }
      const c = parseVnDigitOrNumber(chucDigit);
      return c !== null ? `${Math.round(h * 100 + c * 10)}k` : m;
    }
  );
  // 4d. "(một/hai/...)? trăm <2..9>": "trăm hai" -> "120k", "hai trăm năm" -> "250k"
  text = text.replace(
    new RegExp(
      `(?<!(?:phần|phan)\\s)${LB}(?:(\\d|${D1_9})\\s+)?(?:trăm|tram)\\s+(${D2_9})(?:\\s*(?:${K_UNIT}|đồng|dong))?${RB}`,
      "giu"
    ),
    (m, hundreds: string | undefined, tens: string) => {
      const h = hundreds ? (parseVnDigitOrNumber(hundreds) ?? 1) : 1;
      const t = parseVnDigitOrNumber(tens);
      return t !== null ? `${Math.round(h * 100 + t * 10)}k` : m;
    }
  );
  // 4e. "<1..9> trăm (nghìn/k/đồng)?": "một trăm" -> "100k", "hai trăm nghìn" -> "200k"
  text = text.replace(
    new RegExp(
      `(?<!(?:phần|phan)\\s)${LB}(\\d|${D1_9})\\s+(?:trăm|tram)(?:\\s*(?:${K_UNIT}|đồng|dong))?${RB}`,
      "giu"
    ),
    (m, hundreds: string) => {
      const h = parseVnDigitOrNumber(hundreds);
      return h !== null ? `${Math.round(h * 100)}k` : m;
    }
  );
  // 4f. "trăm nghìn / trăm ngàn / trăm k" -> "100k"
  text = text.replace(
    new RegExp(`(?<!(?:phần|phan)\\s)${LB}(?:trăm|tram)\\s+${K_UNIT}${RB}`, "giu"),
    "100k"
  );

  // 5. Xị / Lít (1 xị = 1 lít = 100k)
  // 5a. "(một/hai/1/2)? xị/lít rưỡi" -> 150k / 250k
  text = text.replace(
    new RegExp(`${LB}(?:(\\d+|${D1_9})\\s*)?${XI_UNIT}\\s+${RUOI}${RB}`, "giu"),
    (_m, num?: string) => {
      const n = num ? (parseVnDigitOrNumber(num) ?? 1) : 1;
      return `${Math.round(n * 100 + 50)}k`;
    }
  );
  // 5b. "(2 / 1,5 / hai) (xị|lít)" -> nhân 100k ("2 xị" -> "200k")
  text = text.replace(
    new RegExp(`${LB}(\\d+(?:[.,]\\d+)?|${D1_9})\\s*${XI_UNIT}${RB}`, "giu"),
    (m, num: string) => {
      const n = parseVnDigitOrNumber(num);
      return n !== null ? `${Math.round(n * 100)}k` : m;
    }
  );

  // 6. Chục (1 chục = 10k): "năm chục"/"5 chục" -> "50k", "ba chục" -> "30k", "hai chục" -> "20k"
  text = text.replace(
    new RegExp(
      `${LB}(\\d{1,2}|${D1_9})\\s*(?:chục|chuc)\\s+${RUOI}(?:\\s*${K_UNIT})?${RB}`,
      "giu"
    ),
    (m, num: string) => {
      const n = parseVnDigitOrNumber(num);
      return n !== null ? `${Math.round(n * 10 + 5)}k` : m;
    }
  );
  text = text.replace(
    new RegExp(
      `${LB}(\\d{1,2}|${D1_9})\\s*(?:chục|chuc)(?:\\s*${K_UNIT})?${RB}`,
      "giu"
    ),
    (m, num: string) => {
      const n = parseVnDigitOrNumber(num);
      return n !== null ? `${Math.round(n * 10)}k` : m;
    }
  );

  // 7. Chữ số đứng trực tiếp trước đơn vị nghìn/ca/k ("hai năm nghìn", "năm ca", "năm nghìn rưỡi")
  text = text.replace(
    new RegExp(`${LB}(${D2_9})\\s+(${D1_9})\\s*${K_UNIT}${RB}`, "giu"),
    (m, tens: string, ones: string) => {
      const t = parseVnDigitOrNumber(tens);
      const o = parseVnDigitOrNumber(ones);
      return t !== null && o !== null ? `${t * 10 + o}k` : m;
    }
  );
  text = text.replace(
    new RegExp(`${LB}(${D1_9})\\s*${K_UNIT}\\s+${RUOI}${RB}`, "giu"),
    (m, digit: string) => {
      const d = parseVnDigitOrNumber(digit);
      return d !== null ? `${d}.5k` : m;
    }
  );
  text = text.replace(
    new RegExp(`${LB}(${D1_9})\\s*${K_UNIT}${RB}`, "giu"),
    (m, digit: string) => {
      const d = parseVnDigitOrNumber(digit);
      return d !== null ? `${d}k` : m;
    }
  );

  // 8. Chuẩn hóa đơn vị mà mic hay nghe nhầm sau chữ số:
  // "5 nghìn rưỡi" -> "5.5k", "35 ca" -> "35k", "25 nghìn" -> "25k"
  text = text.replace(
    new RegExp(`${LB}(\\d+)\\s*${K_UNIT}\\s+${RUOI}${RB}`, "giu"),
    "$1.5k"
  );
  text = text.replace(
    new RegExp(`${LB}(\\d+(?:[.,]\\d+)?)\\s*${K_UNIT}${RB}`, "giu"),
    "$1k"
  );

  // 9. Xóa dấu chấm câu bám sau đơn vị tiền và cuối câu
  text = text
    .replace(/(\d+(?:[.,]\d+)?(?:k|tr|đ|d))\.(?=\s|$)/giu, "$1")
    .replace(/[.,!?;:]+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return text;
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
  const input = normalizeVietnameseVoiceText(rawText);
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
