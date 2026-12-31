import type * as React from "react";
import {
  Bike,
  Cloud,
  Droplets,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  Music,
  PlayCircle,
  ReceiptText,
  Repeat,
  Sparkles,
  Timer,
  Wifi,
  Zap,
} from "lucide-react";
import type { ItemType } from "@/types/database";

export interface ServiceVisual {
  key: string;
  icon: React.ComponentType<{ className?: string }>;
  bgClass: string;
  softBgClass: string;
  textClass: string;
  borderClass: string;
}

const SERVICE_VISUALS: Record<string, ServiceVisual> = {
  rent: {
    key: "rent",
    icon: Home,
    bgClass: "bg-orange-500 text-white",
    softBgClass: "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
    textClass: "text-orange-600",
    borderClass: "border-orange-200 dark:border-orange-900/60",
  },
  utilities: {
    key: "utilities",
    icon: Zap,
    bgClass: "bg-gradient-to-br from-sky-500 to-amber-400 text-white",
    softBgClass: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    textClass: "text-amber-600",
    borderClass: "border-amber-200 dark:border-amber-900/60",
  },
  water: {
    key: "water",
    icon: Droplets,
    bgClass: "bg-sky-500 text-white",
    softBgClass: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
    textClass: "text-sky-600",
    borderClass: "border-sky-200 dark:border-sky-900/60",
  },
  telecom: {
    key: "telecom",
    icon: Wifi,
    bgClass: "bg-teal-500 text-white",
    softBgClass: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
    textClass: "text-teal-600",
    borderClass: "border-teal-200 dark:border-teal-900/60",
  },
  parking: {
    key: "parking",
    icon: Bike,
    bgClass: "bg-green-500 text-white",
    softBgClass: "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300",
    textClass: "text-green-600",
    borderClass: "border-green-200 dark:border-green-900/60",
  },
  video: {
    key: "video",
    icon: PlayCircle,
    bgClass: "bg-rose-500 text-white",
    softBgClass: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    textClass: "text-rose-600",
    borderClass: "border-rose-200 dark:border-rose-900/60",
  },
  spotify: {
    key: "spotify",
    icon: Music,
    bgClass: "bg-emerald-600 text-white",
    softBgClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    textClass: "text-emerald-600",
    borderClass: "border-emerald-200 dark:border-emerald-900/60",
  },
  ai: {
    key: "ai",
    icon: Sparkles,
    bgClass: "bg-violet-500 text-white",
    softBgClass: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
    textClass: "text-violet-600",
    borderClass: "border-violet-200 dark:border-violet-900/60",
  },
  cloud: {
    key: "cloud",
    icon: Cloud,
    bgClass: "bg-sky-500 text-white",
    softBgClass: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
    textClass: "text-sky-600",
    borderClass: "border-sky-200 dark:border-sky-900/60",
  },
  gaming: {
    key: "gaming",
    icon: Gamepad2,
    bgClass: "bg-indigo-500 text-white",
    softBgClass: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
    textClass: "text-indigo-600",
    borderClass: "border-indigo-200 dark:border-indigo-900/60",
  },
  health: {
    key: "health",
    icon: HeartPulse,
    bgClass: "bg-cyan-500 text-white",
    softBgClass: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
    textClass: "text-cyan-600",
    borderClass: "border-cyan-200 dark:border-cyan-900/60",
  },
  study: {
    key: "study",
    icon: GraduationCap,
    bgClass: "bg-purple-500 text-white",
    softBgClass: "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
    textClass: "text-purple-600",
    borderClass: "border-purple-200 dark:border-purple-900/60",
  },
  trial: {
    key: "trial",
    icon: Timer,
    bgClass: "bg-gradient-to-br from-violet-500 to-orange-500 text-white",
    softBgClass: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    textClass: "text-amber-600",
    borderClass: "border-amber-200 dark:border-amber-900/60",
  },
  subscription: {
    key: "subscription",
    icon: Repeat,
    bgClass: "bg-pink-500 text-white",
    softBgClass: "bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300",
    textClass: "text-pink-600",
    borderClass: "border-pink-200 dark:border-pink-900/60",
  },
  fixed_bill: {
    key: "fixed_bill",
    icon: ReceiptText,
    bgClass: "bg-emerald-500 text-white",
    softBgClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    textClass: "text-emerald-600",
    borderClass: "border-emerald-200 dark:border-emerald-900/60",
  },
};

export function getServiceVisualByKey(key: string): ServiceVisual {
  return SERVICE_VISUALS[key] ?? SERVICE_VISUALS.fixed_bill;
}

/**
 * Tự động nhận diện icon và bảng màu nổi bật theo từ khóa trong tên khoản chi / danh mục / loại.
 */
export function resolveServiceVisual(input: {
  name?: string | null;
  category?: string | null;
  item_type?: ItemType;
}): ServiceVisual {
  const text = `${input.name ?? ""} ${input.category ?? ""}`.toLowerCase();

  if (
    text.includes("spotify") ||
    text.includes("apple music") ||
    text.includes("nhạc") ||
    text.includes("zing mp3")
  ) {
    return SERVICE_VISUALS.spotify;
  }

  if (
    text.includes("netflix") ||
    text.includes("youtube") ||
    text.includes("fpt play") ||
    text.includes("vieon") ||
    text.includes("phim")
  ) {
    return SERVICE_VISUALS.video;
  }

  if (
    text.includes("chatgpt") ||
    text.includes("gemini") ||
    text.includes("cursor") ||
    text.includes("claude") ||
    text.includes("copilot") ||
    text.includes("openai") ||
    text.includes("gói ai") ||
    /\bai\b/.test(text)
  ) {
    return SERVICE_VISUALS.ai;
  }

  if (
    text.includes("icloud") ||
    text.includes("google one") ||
    text.includes("onedrive") ||
    text.includes("dropbox") ||
    text.includes("lưu trữ") ||
    text.includes("cloud")
  ) {
    return SERVICE_VISUALS.cloud;
  }

  if (text.includes("điện") || text.includes("nước")) {
    return text.includes("nước") && !text.includes("điện")
      ? SERVICE_VISUALS.water
      : SERVICE_VISUALS.utilities;
  }

  if (
    text.includes("phòng") ||
    text.includes("trọ") ||
    text.includes("nhà") ||
    text.includes("thuê")
  ) {
    if (text.includes("thuê pin") || text.includes("xe")) {
      return SERVICE_VISUALS.parking;
    }
    return SERVICE_VISUALS.rent;
  }

  if (
    text.includes("4g") ||
    text.includes("5g") ||
    text.includes("wifi") ||
    text.includes("internet") ||
    text.includes("mạng") ||
    text.includes("viettel") ||
    text.includes("vinaphone") ||
    text.includes("mobifone") ||
    text.includes("viễn thông")
  ) {
    return SERVICE_VISUALS.telecom;
  }

  if (
    text.includes("gửi xe") ||
    text.includes("thuê pin") ||
    text.includes("xe máy") ||
    text.includes("đi lại")
  ) {
    return SERVICE_VISUALS.parking;
  }

  if (
    text.includes("gym") ||
    text.includes("bảo hiểm") ||
    text.includes("sức khỏe")
  ) {
    return SERVICE_VISUALS.health;
  }

  if (text.includes("game") || text.includes("steam") || text.includes("nitro")) {
    return SERVICE_VISUALS.gaming;
  }

  if (text.includes("học") || text.includes("coursera") || text.includes("duolingo")) {
    return SERVICE_VISUALS.study;
  }

  if (input.item_type === "trial") return SERVICE_VISUALS.trial;
  if (input.item_type === "subscription") return SERVICE_VISUALS.subscription;
  return SERVICE_VISUALS.fixed_bill;
}
