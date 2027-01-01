export type MascotSlot = "hat" | "eyewear" | "accessory";

export interface MascotEquipped {
  hat?: string | null;
  eyewear?: string | null;
  accessory?: string | null;
}

export interface MascotItemDef {
  key: string;
  slot: MascotSlot;
  name: string;
  price: number;
  emoji: string;
  freeForPro?: boolean;
  proExclusive?: boolean;
  bgClass: string;
}

export const MASCOT_SLOT_TABS: Array<{
  slot: MascotSlot;
  label: string;
  emoji: string;
}> = [
  { slot: "hat", label: "Mũ", emoji: "🧢" },
  { slot: "eyewear", label: "Kính", emoji: "🕶️" },
  { slot: "accessory", label: "Phụ kiện", emoji: "🎀" },
];

export const MASCOT_ITEMS: MascotItemDef[] = [
  // ================= MŨ (hat) =================
  {
    key: "hat_cap",
    slot: "hat",
    name: "Mũ lưỡi trai",
    price: 30,
    emoji: "🧢",
    bgClass: "bg-[#E0F2FE] dark:bg-sky-950/60",
  },
  {
    key: "hat_strawberry",
    slot: "hat",
    name: "Mũ len dâu tây",
    price: 50,
    emoji: "🍓",
    bgClass: "bg-[#FFE4EC] dark:bg-rose-950/60",
  },
  {
    key: "hat_cat_ears",
    slot: "hat",
    name: "Tai mèo dễ thương",
    price: 60,
    emoji: "🐱",
    bgClass: "bg-[#FCE7F3] dark:bg-pink-950/60",
  },
  {
    key: "hat_wizard",
    slot: "hat",
    name: "Mũ phù thủy",
    price: 80,
    emoji: "🧙",
    bgClass: "bg-[#F3E8FF] dark:bg-violet-950/60",
  },
  {
    key: "hat_crown",
    slot: "hat",
    name: "Vương miện vàng",
    price: 120,
    emoji: "👑",
    freeForPro: true,
    proExclusive: true,
    bgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
  },

  // ================= KÍNH (eyewear) =================
  {
    key: "eye_round",
    slot: "eyewear",
    name: "Kính tròn tri thức",
    price: 30,
    emoji: "🤓",
    bgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
  },
  {
    key: "eye_shades",
    slot: "eyewear",
    name: "Kính râm ngầu lòi",
    price: 50,
    emoji: "🕶️",
    bgClass: "bg-slate-100 dark:bg-slate-800/80",
  },
  {
    key: "eye_heart",
    slot: "eyewear",
    name: "Kính trái tim hồng",
    price: 60,
    emoji: "💖",
    bgClass: "bg-[#FFE4EC] dark:bg-rose-950/60",
  },
  {
    key: "eye_star",
    slot: "eyewear",
    name: "Kính ngôi sao",
    price: 80,
    emoji: "⭐",
    freeForPro: true,
    proExclusive: true,
    bgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
  },

  // ================= PHỤ KIỆN (accessory) =================
  {
    key: "acc_bow",
    slot: "accessory",
    name: "Nơ đỏ xinh",
    price: 25,
    emoji: "🎀",
    bgClass: "bg-[#FFE4EC] dark:bg-rose-950/60",
  },
  {
    key: "acc_scarf",
    slot: "accessory",
    name: "Khăn choàng cổ ấm",
    price: 45,
    emoji: "🧣",
    bgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
  },
  {
    key: "acc_headphones",
    slot: "accessory",
    name: "Tai nghe nhạc",
    price: 70,
    emoji: "🎧",
    bgClass: "bg-[#E0F2FE] dark:bg-sky-950/60",
  },
  {
    key: "acc_wings",
    slot: "accessory",
    name: "Cánh thiên thần nhỏ",
    price: 100,
    emoji: "🪽",
    freeForPro: true,
    proExclusive: true,
    bgClass: "bg-[#F3E8FF] dark:bg-violet-950/60",
  },
];

export function getMascotItem(
  key: string | null | undefined
): MascotItemDef | null {
  if (!key) return null;
  return MASCOT_ITEMS.find((item) => item.key === key) ?? null;
}

export function getMascotItemsBySlot(slot: MascotSlot): MascotItemDef[] {
  return MASCOT_ITEMS.filter((item) => item.slot === slot);
}

export function isMascotItemOwned(
  itemKey: string,
  inventoryKeys: string[],
  isPro: boolean
): boolean {
  const def = getMascotItem(itemKey);
  if (!def) return false;
  if ((def.freeForPro || def.proExclusive) && isPro) return true;
  return inventoryKeys.includes(itemKey);
}
