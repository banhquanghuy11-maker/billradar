export const AVATAR_PRESET_IDS = [
  "preset:tingvi-classic",
  "preset:tingvi-cool",
  "preset:tingvi-rich",
  "preset:tingvi-sleepy",
  "preset:tingvi-fire",
  "preset:tingvi-party",
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESET_IDS)[number];

export interface AvatarPresetMeta {
  id: AvatarPresetId;
  label: string;
  tagline: string;
  bgClass: string;
}

export const AVATAR_PRESETS: AvatarPresetMeta[] = [
  {
    id: "preset:tingvi-classic",
    label: "Kinh điển",
    tagline: "Ví cười tươi tắn",
    bgClass: "from-emerald-300 to-teal-500",
  },
  {
    id: "preset:tingvi-cool",
    label: "Ngầu lòi",
    tagline: "Kính râm thảnh thơi",
    bgClass: "from-sky-400 to-indigo-500",
  },
  {
    id: "preset:tingvi-rich",
    label: "Rủng rỉnh",
    tagline: "Vương miện & xu vàng",
    bgClass: "from-amber-300 to-yellow-500",
  },
  {
    id: "preset:tingvi-sleepy",
    label: "Buồn ngủ",
    tagline: "Chế độ đêm êm dịu",
    bgClass: "from-violet-400 to-purple-600",
  },
  {
    id: "preset:tingvi-fire",
    label: "Rực lửa",
    tagline: "Giữ chuỗi siêu đỉnh",
    bgClass: "from-orange-400 to-rose-500",
  },
  {
    id: "preset:tingvi-party",
    label: "Tiệc tùng",
    tagline: "Vui hết nấc",
    bgClass: "from-pink-400 to-fuchsia-500",
  },
];

export function isAvatarPreset(value: string | null | undefined): value is AvatarPresetId {
  if (!value) return false;
  return (AVATAR_PRESET_IDS as readonly string[]).includes(value);
}

export const COVER_THEME_KEYS = [
  "emerald",
  "sunset",
  "ocean",
  "berry",
  "gold",
  "midnight",
] as const;

export type CoverThemeKey = (typeof COVER_THEME_KEYS)[number];

export interface CoverThemeMeta {
  key: CoverThemeKey;
  label: string;
  gradientClass: string;
  swatchClass: string;
}

export const COVER_THEMES: CoverThemeMeta[] = [
  {
    key: "emerald",
    label: "Xanh ngọc",
    gradientClass: "from-emerald-400 via-emerald-500 to-teal-600",
    swatchClass: "bg-gradient-to-br from-emerald-400 to-teal-600",
  },
  {
    key: "sunset",
    label: "Hoàng hôn",
    gradientClass: "from-amber-400 via-orange-500 to-rose-500",
    swatchClass: "bg-gradient-to-br from-amber-400 to-rose-500",
  },
  {
    key: "ocean",
    label: "Đại dương",
    gradientClass: "from-sky-400 via-blue-500 to-indigo-600",
    swatchClass: "bg-gradient-to-br from-sky-400 to-indigo-600",
  },
  {
    key: "berry",
    label: "Dâu tím",
    gradientClass: "from-pink-500 via-fuchsia-500 to-purple-600",
    swatchClass: "bg-gradient-to-br from-pink-500 to-purple-600",
  },
  {
    key: "gold",
    label: "Vàng kim",
    gradientClass: "from-yellow-400 via-amber-500 to-orange-500",
    swatchClass: "bg-gradient-to-br from-yellow-400 to-orange-500",
  },
  {
    key: "midnight",
    label: "Đêm sao",
    gradientClass: "from-slate-800 via-indigo-900 to-slate-950",
    swatchClass: "bg-gradient-to-br from-slate-800 to-indigo-950",
  },
];

export function getCoverThemeMeta(theme?: string | null): CoverThemeMeta {
  return (
    COVER_THEMES.find((t) => t.key === theme) ?? COVER_THEMES[0]
  );
}

/**
 * Xác thực avatar_url lưu trong profiles:
 * cho phép null, preset:tingvi-*, hoặc URL https:// hợp lệ.
 */
export function isValidAvatarValue(val: string | null | undefined): boolean {
  if (val === null || val === undefined) return true;
  const trimmed = val.trim();
  if (trimmed.length === 0) return true;
  if (isAvatarPreset(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
