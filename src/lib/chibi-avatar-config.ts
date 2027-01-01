import type { Options as AdventurerOptions } from "@dicebear/adventurer";

export type ChibiGender = "boy" | "girl";
export type ChibiMood = "auto" | "happy" | "radiant" | "worried" | "sleepy";

export type AdventurerHairId = NonNullable<AdventurerOptions["hair"]>[number];
export type AdventurerEyesId = NonNullable<AdventurerOptions["eyes"]>[number];
export type AdventurerEyebrowsId = NonNullable<
  AdventurerOptions["eyebrows"]
>[number];
export type AdventurerMouthId = NonNullable<AdventurerOptions["mouth"]>[number];
export type AdventurerGlassesId = NonNullable<
  AdventurerOptions["glasses"]
>[number];
export type AdventurerEarringsId = NonNullable<
  AdventurerOptions["earrings"]
>[number];
export type AdventurerFeatureId = NonNullable<
  AdventurerOptions["features"]
>[number];

export type ChibiAvatarConfig = {
  gender: ChibiGender;
  hair: AdventurerHairId;
  hairColor: string;
  eyes: AdventurerEyesId;
  eyebrows: AdventurerEyebrowsId;
  mouth: AdventurerMouthId;
  glasses: AdventurerGlassesId | "none";
  earrings: AdventurerEarringsId | "none";
  features: AdventurerFeatureId | "none";
  skinColor: string;
  backgroundColor: string;
  mood: ChibiMood;
};

export const CHIBI_GENDERS = [
  { id: "boy", label: "Nam", emoji: "👦" },
  { id: "girl", label: "Nữ", emoji: "👧" },
] as const;

export interface AvatarChoiceItem<T extends string = string> {
  id: T;
  label: string;
  emoji?: string;
  color?: string;
  genders?: readonly ChibiGender[];
  unlockCost?: number;
}

export const CHIBI_HAIR_STYLES: readonly AvatarChoiceItem<AdventurerHairId>[] =
  [
    // Nam: short01 – short16
    { id: "short01", label: "Gọn nhẹ", genders: ["boy"] },
    { id: "short02", label: "Rẽ ngôi", genders: ["boy"] },
    { id: "short03", label: "Tự nhiên", genders: ["boy"] },
    { id: "short04", label: "Hàn Quốc", genders: ["boy"] },
    { id: "short05", label: "Mái lệch", genders: ["boy"] },
    { id: "short06", label: "Cắt ngắn", genders: ["boy"] },
    { id: "short07", label: "Bồng bềnh", genders: ["boy"] },
    { id: "short08", label: "Hai mái", genders: ["boy"] },
    { id: "short09", label: "Năng động", genders: ["boy"] },
    { id: "short10", label: "Mái thưa", genders: ["boy"] },
    { id: "short11", label: "Layer gọn", genders: ["boy"] },
    { id: "short12", label: "Xoăn nhẹ", genders: ["boy"] },
    { id: "short13", label: "Cổ điển", genders: ["boy"] },
    { id: "short14", label: "Thể thao", genders: ["boy"] },
    { id: "short15", label: "Vuốt sao", genders: ["boy"], unlockCost: 30 },
    { id: "short16", label: "Xoăn nghệ sĩ", genders: ["boy"], unlockCost: 40 },

    // Nữ: long01 – long20
    { id: "long01", label: "Dài thẳng", genders: ["girl"] },
    { id: "long02", label: "Xoăn lơi", genders: ["girl"] },
    { id: "long03", label: "Ngôi giữa", genders: ["girl"] },
    { id: "long04", label: "Bob ngắn", genders: ["girl"] },
    { id: "long05", label: "Tầng nhẹ", genders: ["girl"] },
    { id: "long06", label: "Mái bằng", genders: ["girl"] },
    { id: "long07", label: "Ngang vai", genders: ["girl"] },
    { id: "long08", label: "Cúp đuôi", genders: ["girl"] },
    { id: "long09", label: "Xoăn sóng", genders: ["girl"] },
    { id: "long10", label: "Đuôi ngựa", genders: ["girl"] },
    { id: "long11", label: "Buộc cao", genders: ["girl"] },
    { id: "long12", label: "Tết nhẹ", genders: ["girl"] },
    { id: "long13", label: "Búi thấp", genders: ["girl"] },
    { id: "long14", label: "Búi hai bên", genders: ["girl"] },
    { id: "long15", label: "Sóng nước", genders: ["girl"] },
    { id: "long16", label: "Mái bay", genders: ["girl"] },
    { id: "long17", label: "Dài dày", genders: ["girl"] },
    { id: "long18", label: "Uốn bồng", genders: ["girl"] },
    { id: "long19", label: "Công chúa", genders: ["girl"], unlockCost: 30 },
    { id: "long20", label: "Sóng VIP", genders: ["girl"], unlockCost: 40 },
  ] as const;

export const CHIBI_HAIR_COLORS: readonly {
  id: string;
  label: string;
  color: string;
}[] = [
  { id: "0e0e0e", label: "Đen tuyền", color: "#0e0e0e" },
  { id: "562306", label: "Nâu đậm", color: "#562306" },
  { id: "6a4e35", label: "Nâu hạt dẻ", color: "#6a4e35" },
  { id: "ac6511", label: "Nâu mật ong", color: "#ac6511" },
  { id: "cb6820", label: "Cam đồng", color: "#cb6820" },
  { id: "ab2a18", label: "Đỏ rượu", color: "#ab2a18" },
  { id: "e5d7a3", label: "Vàng bạch kim", color: "#e5d7a3" },
  { id: "afafaf", label: "Xám khói", color: "#afafaf" },
  { id: "dba3be", label: "Hồng pastel", color: "#dba3be" },
  { id: "592454", label: "Tím mận", color: "#592454" },
  { id: "85c2c6", label: "Xanh mint", color: "#85c2c6" },
] as const;

export const CHIBI_EYES: readonly AvatarChoiceItem<AdventurerEyesId>[] = [
  { id: "variant23", label: "Long lanh" },
  { id: "variant26", label: "Tươi tắn" },
  { id: "variant01", label: "Sắc nét" },
  { id: "variant19", label: "Cười tít" },
  { id: "variant22", label: "Nháy mắt" },
  { id: "variant12", label: "Điềm tĩnh" },
  { id: "variant25", label: "Tinh nghịch" },
  { id: "variant02", label: "Dịu dàng" },
  { id: "variant13", label: "Ngầu nhẹ" },
  { id: "variant20", label: "Thư giãn" },
] as const;

export const CHIBI_EYEBROWS: readonly AvatarChoiceItem<AdventurerEyebrowsId>[] =
  [
    { id: "variant01", label: "Tự nhiên" },
    { id: "variant02", label: "Thanh thoát" },
    { id: "variant05", label: "Năng động" },
    { id: "variant07", label: "Sắc sảo" },
    { id: "variant09", label: "Hiền hòa" },
    { id: "variant10", label: "Tự tin" },
  ] as const;

export const CHIBI_MOUTHS: readonly AvatarChoiceItem<AdventurerMouthId>[] = [
  { id: "variant02", label: "Cười hiền" },
  { id: "variant01", label: "Cười tươi" },
  { id: "variant26", label: "Rạng rỡ" },
  { id: "variant29", label: "Dễ thương" },
  { id: "variant30", label: "Hào hứng" },
  { id: "variant05", label: "Vui vẻ" },
  { id: "variant10", label: "Tự tin" },
  { id: "variant09", label: "Điềm đạm" },
  { id: "variant21", label: "Bất ngờ" },
  { id: "variant19", label: "Ngầu lỳ" },
] as const;

export interface ExpressionPreset {
  id: string;
  label: string;
  emoji: string;
  eyes: AdventurerEyesId;
  eyebrows: AdventurerEyebrowsId;
  mouth: AdventurerMouthId;
}

export const CHIBI_EXPRESSION_PRESETS: readonly ExpressionPreset[] = [
  {
    id: "happy",
    label: "Vui vẻ",
    emoji: "😊",
    eyes: "variant26",
    eyebrows: "variant01",
    mouth: "variant01",
  },
  {
    id: "confident",
    label: "Tự tin",
    emoji: "😌",
    eyes: "variant01",
    eyebrows: "variant10",
    mouth: "variant10",
  },
  {
    id: "cool",
    label: "Ngầu",
    emoji: "😎",
    eyes: "variant12",
    eyebrows: "variant07",
    mouth: "variant09",
  },
  {
    id: "cute",
    label: "Dễ thương",
    emoji: "🥰",
    eyes: "variant23",
    eyebrows: "variant02",
    mouth: "variant29",
  },
  {
    id: "radiant",
    label: "Rạng rỡ",
    emoji: "🤩",
    eyes: "variant19",
    eyebrows: "variant05",
    mouth: "variant26",
  },
  {
    id: "wink",
    label: "Nháy mắt",
    emoji: "😉",
    eyes: "variant22",
    eyebrows: "variant05",
    mouth: "variant02",
  },
] as const;

export const CHIBI_GLASSES: readonly AvatarChoiceItem<
  AdventurerGlassesId | "none"
>[] = [
  { id: "none", label: "Không đeo", emoji: "🙂" },
  { id: "variant04", label: "Kính tròn lớn", emoji: "🤓" },
  { id: "variant03", label: "Kính tròn nhỏ", emoji: "👓" },
  { id: "variant02", label: "Kính vuông", emoji: "🧐" },
  { id: "variant01", label: "Kính râm ngầu", emoji: "😎", unlockCost: 40 },
  { id: "variant05", label: "Kính phi công", emoji: "🕶️", unlockCost: 30 },
] as const;

export const CHIBI_EARRINGS: readonly AvatarChoiceItem<
  AdventurerEarringsId | "none"
>[] = [
  { id: "none", label: "Không đeo", emoji: "🙂" },
  { id: "variant06", label: "Khuyên nụ", emoji: "✨" },
  { id: "variant01", label: "Khuyên móc", emoji: "💫" },
  { id: "variant02", label: "Khuyên tròn", emoji: "⭕" },
  { id: "variant03", label: "Khuyên đôi", emoji: "⭐" },
  { id: "variant05", label: "Khuyên vành", emoji: "🌙" },
  { id: "variant04", label: "Khuyên cá tính", emoji: "💎", unlockCost: 30 },
] as const;

export const CHIBI_FEATURES: readonly AvatarChoiceItem<
  AdventurerFeatureId | "none"
>[] = [
  { id: "none", label: "Tự nhiên", emoji: "✨" },
  { id: "blush", label: "Má hồng", emoji: "🌸" },
  { id: "freckles", label: "Tàn nhang", emoji: "☀️" },
  { id: "birthmark", label: "Nốt ruồi", emoji: "💫" },
  { id: "mustache", label: "Ria mép", emoji: "🥸" },
] as const;

export const CHIBI_SKIN_COLORS: readonly {
  id: string;
  label: string;
  color: string;
}[] = [
  { id: "f2d3b1", label: "Sáng", color: "#f2d3b1" },
  { id: "ecad80", label: "Tự nhiên", color: "#ecad80" },
  { id: "d08b5b", label: "Ấm áp", color: "#d08b5b" },
  { id: "9e5622", label: "Rám nắng", color: "#9e5622" },
] as const;

export const CHIBI_BG_COLORS: readonly {
  id: string;
  label: string;
  color: string;
  unlockCost?: number;
}[] = [
  { id: "d1fae5", label: "Xanh ngọc", color: "#d1fae5" },
  { id: "e0f2fe", label: "Xanh trời", color: "#e0f2fe" },
  { id: "fef3c7", label: "Kem ấm", color: "#fef3c7" },
  { id: "ffe4e6", label: "Hồng phấn", color: "#ffe4e6" },
  { id: "f1f5f9", label: "Xám dịu", color: "#f1f5f9" },
  { id: "fde68a", label: "Vàng VIP", color: "#fde68a", unlockCost: 50 },
  { id: "ddd6fe", label: "Tím tinh vân", color: "#ddd6fe", unlockCost: 40 },
  { id: "fbcfe8", label: "Anh đào VIP", color: "#fbcfe8", unlockCost: 30 },
] as const;

export const CHIBI_MOODS = [
  { id: "auto", label: "Tự đổi", emoji: "✨" },
  { id: "happy", label: "Vui vẻ", emoji: "😊" },
  { id: "radiant", label: "Rạng rỡ", emoji: "🤩" },
  { id: "worried", label: "Lo lắng", emoji: "😟" },
  { id: "sleepy", label: "Ngủ gật", emoji: "😴" },
] as const;

export const DEFAULT_CHIBI_AVATAR_CONFIG: ChibiAvatarConfig = {
  gender: "boy",
  hair: "short04",
  hairColor: "0e0e0e",
  eyes: "variant26",
  eyebrows: "variant01",
  mouth: "variant01",
  glasses: "none",
  earrings: "none",
  features: "blush",
  skinColor: "f2d3b1",
  backgroundColor: "d1fae5",
  mood: "auto",
};

export interface AvatarUnlockableItem {
  id: string;
  category: "hair" | "glasses" | "earrings" | "bg";
  itemKey: string;
  label: string;
  price: number;
}

export const CHIBI_UNLOCKABLE_ITEMS: readonly AvatarUnlockableItem[] = [
  ...CHIBI_HAIR_STYLES.filter(
    (
      item
    ): item is AvatarChoiceItem<AdventurerHairId> & { unlockCost: number } =>
      typeof item.unlockCost === "number"
  ).map((item) => ({
    id: `hair:${item.id}`,
    category: "hair" as const,
    itemKey: item.id,
    label: `Kiểu tóc ${item.label}`,
    price: item.unlockCost,
  })),
  ...CHIBI_GLASSES.filter(
    (
      item
    ): item is AvatarChoiceItem<AdventurerGlassesId | "none"> & {
      unlockCost: number;
    } => typeof item.unlockCost === "number"
  ).map((item) => ({
    id: `glasses:${item.id}`,
    category: "glasses" as const,
    itemKey: item.id,
    label: item.label,
    price: item.unlockCost,
  })),
  ...CHIBI_EARRINGS.filter(
    (
      item
    ): item is AvatarChoiceItem<AdventurerEarringsId | "none"> & {
      unlockCost: number;
    } => typeof item.unlockCost === "number"
  ).map((item) => ({
    id: `earrings:${item.id}`,
    category: "earrings" as const,
    itemKey: item.id,
    label: item.label,
    price: item.unlockCost,
  })),
  ...CHIBI_BG_COLORS.filter(
    (
      item
    ): item is (typeof CHIBI_BG_COLORS)[number] & { unlockCost: number } =>
      typeof item.unlockCost === "number"
  ).map((item) => ({
    id: `bg:${item.id}`,
    category: "bg" as const,
    itemKey: item.id,
    label: `Nền ${item.label}`,
    price: item.unlockCost,
  })),
];

const isOneOf = <T extends string>(
  value: unknown,
  values: readonly { id: T }[]
): value is T =>
  typeof value === "string" && values.some((item) => item.id === value);

export function parseChibiAvatarConfig(
  value: unknown
): ChibiAvatarConfig | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const moodValue =
    raw.mood === undefined
      ? "auto"
      : CHIBI_MOODS.find((item) => item.id === raw.mood)?.id;

  if (
    (raw.gender !== "boy" && raw.gender !== "girl") ||
    !isOneOf(raw.hair, CHIBI_HAIR_STYLES) ||
    !isOneOf(raw.hairColor, CHIBI_HAIR_COLORS) ||
    !isOneOf(raw.eyes, CHIBI_EYES) ||
    !isOneOf(raw.eyebrows, CHIBI_EYEBROWS) ||
    !isOneOf(raw.mouth, CHIBI_MOUTHS) ||
    !isOneOf(raw.glasses, CHIBI_GLASSES) ||
    !isOneOf(raw.earrings, CHIBI_EARRINGS) ||
    !isOneOf(raw.features, CHIBI_FEATURES) ||
    !isOneOf(raw.skinColor, CHIBI_SKIN_COLORS) ||
    !isOneOf(raw.backgroundColor, CHIBI_BG_COLORS) ||
    !moodValue
  ) {
    return null;
  }

  return {
    gender: raw.gender,
    hair: raw.hair,
    hairColor: raw.hairColor,
    eyes: raw.eyes,
    eyebrows: raw.eyebrows,
    mouth: raw.mouth,
    glasses: raw.glasses,
    earrings: raw.earrings,
    features: raw.features,
    skinColor: raw.skinColor,
    backgroundColor: raw.backgroundColor,
    mood: moodValue,
  };
}

const LEGACY_HAIR_MAP: Record<string, AdventurerHairId> = {
  short: "short04",
  korean: "short08",
  ramen: "short12",
  spiky: "short14",
  bob: "long04",
  long: "long01",
  ponytail: "long10",
  buns: "long14",
  wavy: "long09",
};

const LEGACY_HAIR_COLOR_MAP: Record<string, string> = {
  black: "0e0e0e",
  chestnut: "6a4e35",
  honey: "ac6511",
  platinum: "e5d7a3",
  pink: "dba3be",
  navy: "592454",
  wine: "ab2a18",
};

const LEGACY_SKIN_MAP: Record<string, string> = {
  light: "f2d3b1",
  warm: "f2d3b1",
  medium: "ecad80",
  tan: "9e5622",
};

/**
 * Chuẩn hóa cấu hình nhân vật (hỗ trợ chuyển đổi mượt cấu hình SVG cũ sang DiceBear `adventurer`).
 */
export function normalizeChibiAvatarConfig(value: unknown): ChibiAvatarConfig {
  const parsed = parseChibiAvatarConfig(value);
  if (parsed) return parsed;

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return DEFAULT_CHIBI_AVATAR_CONFIG;
  }

  const raw = value as Record<string, unknown>;
  const gender: ChibiGender = raw.gender === "girl" ? "girl" : "boy";
  const legacyHair =
    typeof raw.hairStyle === "string"
      ? LEGACY_HAIR_MAP[raw.hairStyle]
      : undefined;
  const hair: AdventurerHairId = isOneOf(raw.hair, CHIBI_HAIR_STYLES)
    ? raw.hair
    : legacyHair ?? (gender === "girl" ? "long04" : "short04");

  const hairColor = isOneOf(raw.hairColor, CHIBI_HAIR_COLORS)
    ? raw.hairColor
    : typeof raw.hairColor === "string" && LEGACY_HAIR_COLOR_MAP[raw.hairColor]
      ? LEGACY_HAIR_COLOR_MAP[raw.hairColor]
      : DEFAULT_CHIBI_AVATAR_CONFIG.hairColor;

  const skinColor = isOneOf(raw.skinColor, CHIBI_SKIN_COLORS)
    ? raw.skinColor
    : typeof raw.skinTone === "string" && LEGACY_SKIN_MAP[raw.skinTone]
      ? LEGACY_SKIN_MAP[raw.skinTone]
      : DEFAULT_CHIBI_AVATAR_CONFIG.skinColor;

  const glasses: AdventurerGlassesId | "none" = isOneOf(
    raw.glasses,
    CHIBI_GLASSES
  )
    ? raw.glasses
    : raw.accessory === "sunglasses"
      ? "variant01"
      : raw.accessory === "round-glasses"
        ? "variant04"
        : "none";

  const backgroundColor = isOneOf(raw.backgroundColor, CHIBI_BG_COLORS)
    ? raw.backgroundColor
    : raw.hat === "crown"
      ? "fde68a"
      : DEFAULT_CHIBI_AVATAR_CONFIG.backgroundColor;

  const mood: ChibiMood =
    CHIBI_MOODS.find((item) => item.id === raw.mood)?.id ?? "auto";

  return {
    ...DEFAULT_CHIBI_AVATAR_CONFIG,
    gender,
    hair,
    hairColor,
    eyes: isOneOf(raw.eyes, CHIBI_EYES)
      ? raw.eyes
      : DEFAULT_CHIBI_AVATAR_CONFIG.eyes,
    eyebrows: isOneOf(raw.eyebrows, CHIBI_EYEBROWS)
      ? raw.eyebrows
      : DEFAULT_CHIBI_AVATAR_CONFIG.eyebrows,
    mouth: isOneOf(raw.mouth, CHIBI_MOUTHS)
      ? raw.mouth
      : DEFAULT_CHIBI_AVATAR_CONFIG.mouth,
    glasses,
    earrings: isOneOf(raw.earrings, CHIBI_EARRINGS) ? raw.earrings : "none",
    features: isOneOf(raw.features, CHIBI_FEATURES)
      ? raw.features
      : DEFAULT_CHIBI_AVATAR_CONFIG.features,
    skinColor,
    backgroundColor,
    mood,
  };
}

export function getAvatarUnlockId(
  category: AvatarUnlockableItem["category"],
  itemKey: string
): string | null {
  const item = CHIBI_UNLOCKABLE_ITEMS.find(
    (candidate) =>
      candidate.category === category && candidate.itemKey === itemKey
  );
  return item?.id ?? null;
}

export function getLockedAvatarItem(
  config: ChibiAvatarConfig,
  unlockedItems: readonly string[],
  isPro: boolean
): AvatarUnlockableItem | null {
  if (isPro) return null;
  return (
    CHIBI_UNLOCKABLE_ITEMS.find((item) => {
      const selected =
        item.category === "hair"
          ? config.hair === item.itemKey
          : item.category === "glasses"
            ? config.glasses === item.itemKey
            : item.category === "earrings"
              ? config.earrings === item.itemKey
              : config.backgroundColor === item.itemKey;
      return selected && !unlockedItems.includes(item.id);
    }) ?? null
  );
}

/**
 * Chuyển cấu hình nhân vật sang tham số chuẩn của DiceBear `adventurer`.
 */
export function buildAdventurerOptions(
  config: ChibiAvatarConfig,
  runtimeMood?: ChibiMood
): Partial<AdventurerOptions> & {
  seed: string;
  radius: number;
  scale: number;
  backgroundColor: string[];
} {
  const effectiveMood =
    runtimeMood && runtimeMood !== "auto" ? runtimeMood : config.mood;

  let eyes = config.eyes;
  let mouth = config.mouth;

  if (effectiveMood === "radiant") {
    eyes = "variant19";
    mouth = "variant26";
  } else if (effectiveMood === "worried") {
    eyes = "variant08";
    mouth = "variant19";
  } else if (effectiveMood === "sleepy") {
    eyes = "variant20";
    mouth = "variant09";
  }

  return {
    seed: `tingvi-${config.gender}-${config.hair}`,
    radius: 50,
    scale: 105,
    backgroundColor: [config.backgroundColor],
    skinColor: [config.skinColor],
    hair: [config.hair],
    hairProbability: 100,
    hairColor: [config.hairColor],
    eyes: [eyes],
    eyebrows: [config.eyebrows],
    mouth: [mouth],
    glasses: config.glasses === "none" ? [] : [config.glasses],
    glassesProbability: config.glasses === "none" ? 0 : 100,
    earrings: config.earrings === "none" ? [] : [config.earrings],
    earringsProbability: config.earrings === "none" ? 0 : 100,
    features: config.features === "none" ? [] : [config.features],
    featuresProbability: config.features === "none" ? 0 : 100,
  };
}

export function randomFreeChibiConfig(
  random: () => number = Math.random
): ChibiAvatarConfig {
  const pick = <T,>(items: readonly T[]): T =>
    items[Math.min(items.length - 1, Math.floor(random() * items.length))];

  const gender = pick(CHIBI_GENDERS).id;
  const freeHairs = CHIBI_HAIR_STYLES.filter(
    (item) =>
      item.genders?.includes(gender) && typeof item.unlockCost !== "number"
  );
  const preset = pick(CHIBI_EXPRESSION_PRESETS);
  const freeGlasses = CHIBI_GLASSES.filter(
    (item) => typeof item.unlockCost !== "number"
  );
  const freeEarrings = CHIBI_EARRINGS.filter(
    (item) => typeof item.unlockCost !== "number"
  );
  const freeFeatures = CHIBI_FEATURES.filter(
    (item) => item.id !== "mustache" || gender === "boy"
  );
  const freeBackgrounds = CHIBI_BG_COLORS.filter(
    (item) => typeof item.unlockCost !== "number"
  );

  return {
    gender,
    hair: pick(freeHairs).id,
    hairColor: pick(CHIBI_HAIR_COLORS).id,
    eyes: preset.eyes,
    eyebrows: preset.eyebrows,
    mouth: preset.mouth,
    glasses: pick(freeGlasses).id,
    earrings: gender === "girl" ? pick(freeEarrings).id : "none",
    features: pick(freeFeatures).id,
    skinColor: pick(CHIBI_SKIN_COLORS).id,
    backgroundColor: pick(freeBackgrounds).id,
    mood: "auto",
  };
}
