export type ChibiGender = "boy" | "girl";
export type ChibiMood = "auto" | "happy" | "radiant" | "worried" | "sleepy";
export type ChibiAvatarConfig = {
  gender: ChibiGender;
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  outfit: string;
  hat: string;
  accessory: string;
  mood: ChibiMood;
};

export const CHIBI_GENDERS = [
  { id: "boy", label: "Nam", emoji: "👦" },
  { id: "girl", label: "Nữ", emoji: "👧" },
] as const;

export const CHIBI_SKIN_TONES = [
  { id: "light", label: "Sáng", color: "#F8D9C0", shadow: "#EAB99C" },
  { id: "medium", label: "Trung bình", color: "#E9B98E", shadow: "#CB936A" },
  { id: "tan", label: "Rám nắng", color: "#C9875D", shadow: "#A86443" },
  { id: "warm", label: "Ấm", color: "#F0C39B", shadow: "#D89C73" },
] as const;

export const CHIBI_HAIR_STYLES = [
  { id: "short", label: "Tóc ngắn gọn", genders: ["boy"] as ChibiGender[] },
  { id: "korean", label: "Hai mái Hàn Quốc", genders: ["boy"] as ChibiGender[] },
  { id: "ramen", label: "Xoăn mì tôm", genders: ["boy"] as ChibiGender[] },
  { id: "spiky", label: "Vuốt dựng", genders: ["boy"] as ChibiGender[] },
  { id: "bob", label: "Bob ngang vai", genders: ["girl"] as ChibiGender[] },
  { id: "long", label: "Dài thẳng", genders: ["girl"] as ChibiGender[] },
  { id: "ponytail", label: "Buộc đuôi ngựa", genders: ["girl"] as ChibiGender[] },
  { id: "buns", label: "Búi hai bên", genders: ["girl"] as ChibiGender[] },
  { id: "wavy", label: "Xoăn sóng", genders: ["girl"] as ChibiGender[] },
] as const;

export const CHIBI_HAIR_COLORS = [
  { id: "black", label: "Đen", color: "#30252A" },
  { id: "chestnut", label: "Nâu hạt dẻ", color: "#79513B" },
  { id: "honey", label: "Vàng mật ong", color: "#D99A36" },
  { id: "platinum", label: "Bạch kim", color: "#E8D8B8" },
  { id: "pink", label: "Hồng pastel", color: "#E88EA8" },
  { id: "navy", label: "Xanh navy", color: "#34466E" },
  { id: "wine", label: "Đỏ rượu", color: "#8F3D52" },
] as const;

export const CHIBI_OUTFITS = [
  { id: "tee", label: "Áo thun", emoji: "👕" },
  { id: "hoodie", label: "Hoodie", emoji: "🧥" },
  { id: "student", label: "Sơ mi sinh viên", emoji: "🎓" },
  { id: "pinafore", label: "Váy yếm", emoji: "🌼" },
  { id: "business", label: "Vest doanh nhân", emoji: "🤵", unlockCost: 40 },
  { id: "streetwear", label: "Streetwear", emoji: "🧢", unlockCost: 30 },
  { id: "astronaut", label: "Phi hành gia", emoji: "🚀", unlockCost: 80 },
  { id: "pajamas", label: "Pijama gấu", emoji: "🐻", unlockCost: 30 },
  { id: "ao-dai", label: "Áo dài Tết", emoji: "🧧", unlockCost: 50 },
] as const;

export const CHIBI_HATS = [
  { id: "none", label: "Không đội", emoji: "🙂" },
  { id: "cap", label: "Mũ lưỡi trai", emoji: "🧢" },
  { id: "beanie", label: "Mũ len", emoji: "🧶" },
  { id: "cat-ears", label: "Tai mèo", emoji: "🐱" },
  { id: "bunny-ears", label: "Tai thỏ", emoji: "🐰" },
  { id: "space-helmet", label: "Mũ phi hành gia", emoji: "🪖" },
  { id: "crown", label: "Vương miện VIP", emoji: "👑", unlockCost: 80 },
] as const;

export const CHIBI_ACCESSORIES = [
  { id: "none", label: "Không đeo", emoji: "😊" },
  { id: "round-glasses", label: "Kính tròn", emoji: "🤓" },
  { id: "sunglasses", label: "Kính râm", emoji: "😎" },
  { id: "headphones", label: "Tai nghe", emoji: "🎧" },
  { id: "bandage", label: "Băng dán", emoji: "🩹" },
  { id: "hair-bow", label: "Nơ cài tóc", emoji: "🎀" },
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
  skinTone: "medium",
  hairStyle: "short",
  hairColor: "black",
  outfit: "tee",
  hat: "none",
  accessory: "none",
  mood: "auto",
};

export const CHIBI_UNLOCKABLE_ITEMS = [
  ...CHIBI_OUTFITS.filter(
    (item): item is (typeof CHIBI_OUTFITS)[number] & { unlockCost: number } =>
      "unlockCost" in item
  ).map((item) => ({
    id: `outfit:${item.id}`,
    category: "outfit" as const,
    itemKey: item.id,
    label: item.label,
    price: item.unlockCost,
  })),
  ...CHIBI_HATS.filter(
    (item): item is (typeof CHIBI_HATS)[number] & { unlockCost: number } =>
      "unlockCost" in item
  ).map((item) => ({
    id: `hat:${item.id}`,
    category: "hat" as const,
    itemKey: item.id,
    label: item.label,
    price: item.unlockCost,
  })),
];

const isOneOf = (
  value: unknown,
  values: readonly { id: string }[]
): value is string =>
  typeof value === "string" && values.some((item) => item.id === value);

export function parseChibiAvatarConfig(
  value: unknown
): ChibiAvatarConfig | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mood = CHIBI_MOODS.find((item) => item.id === raw.mood);
  if (
    (raw.gender !== "boy" && raw.gender !== "girl") ||
    !isOneOf(raw.skinTone, CHIBI_SKIN_TONES) ||
    !isOneOf(raw.hairStyle, CHIBI_HAIR_STYLES) ||
    !isOneOf(raw.hairColor, CHIBI_HAIR_COLORS) ||
    !isOneOf(raw.outfit, CHIBI_OUTFITS) ||
    !isOneOf(raw.hat, CHIBI_HATS) ||
    !isOneOf(raw.accessory, CHIBI_ACCESSORIES) ||
    !mood
  ) {
    return null;
  }
  return {
    gender: raw.gender,
    skinTone: raw.skinTone,
    hairStyle: raw.hairStyle,
    hairColor: raw.hairColor,
    outfit: raw.outfit,
    hat: raw.hat,
    accessory: raw.accessory,
    mood: mood.id,
  };
}

export function normalizeChibiAvatarConfig(value: unknown): ChibiAvatarConfig {
  return parseChibiAvatarConfig(value) ?? DEFAULT_CHIBI_AVATAR_CONFIG;
}

export function getAvatarUnlockId(
  category: "outfit" | "hat",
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
) {
  if (isPro) return null;
  return (
    CHIBI_UNLOCKABLE_ITEMS.find((item) => {
      const selected =
        item.category === "outfit"
          ? config.outfit === item.itemKey
          : config.hat === item.itemKey;
      return selected && !unlockedItems.includes(item.id);
    }) ?? null
  );
}

export function randomFreeChibiConfig(
  random: () => number = Math.random
): ChibiAvatarConfig {
  const pick = <T,>(items: readonly T[]): T =>
    items[Math.floor(random() * items.length)];
  const gender = pick(CHIBI_GENDERS).id;
  const hairStyles = CHIBI_HAIR_STYLES.filter((item) =>
    item.genders.includes(gender)
  );
  return {
    gender,
    skinTone: pick(CHIBI_SKIN_TONES).id,
    hairStyle: pick(hairStyles).id,
    hairColor: pick(CHIBI_HAIR_COLORS).id,
    outfit: pick(CHIBI_OUTFITS.filter((item) => !("unlockCost" in item))).id,
    hat: pick(CHIBI_HATS.filter((item) => !("unlockCost" in item))).id,
    accessory: pick(CHIBI_ACCESSORIES).id,
    mood: "auto",
  };
}
