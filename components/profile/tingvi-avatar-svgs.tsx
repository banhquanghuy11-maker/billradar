import * as React from "react";
import { cn } from "cn";
import type { AvatarPresetId } from "@/src/lib/avatar-presets";

/**
 * Bộ 6 Avatar linh vật SVG TingVí độc quyền — sắc nét ở mọi kích thước.
 */
export function TingViAvatarPresetSvg({
  preset,
  className,
}: {
  preset: AvatarPresetId;
  className?: string;
}) {
  switch (preset) {
    case "preset:tingvi-cool":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn("size-full select-none", className)}
        >
          <rect width="120" height="120" fill="url(#tv_cool_bg)" />
          <defs>
            <linearGradient id="tv_cool_bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop stopColor="#38BDF8" />
              <stop offset="1" stopColor="#6366F1" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="10" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="102" cy="96" r="14" fill="#FFFFFF" fillOpacity="0.14" />
          {/* Thân ví xanh ngọc */}
          <rect x="20" y="34" width="76" height="60" rx="20" fill="#047857" />
          <rect x="18" y="38" width="78" height="56" rx="19" fill="#10B981" stroke="#047857" strokeWidth="3.5" />
          <rect x="82" y="56" width="22" height="19" rx="9.5" fill="#EC4899" stroke="#9D174D" strokeWidth="3" />
          <circle cx="92" cy="65.5" r="3.8" fill="#FEF08A" />
          {/* Kính râm siêu ngầu */}
          <rect x="28" y="53" width="24" height="15" rx="6" fill="#0F172A" />
          <rect x="58" y="53" width="24" height="15" rx="6" fill="#0F172A" />
          <path d="M52 59H58" stroke="#0F172A" strokeWidth="3.5" />
          <path d="M33 58L41 58" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
          <path d="M63 58L71 58" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
          {/* Cười nhếch tự tin */}
          <path d="M46 77C51 82 62 81 67 75" stroke="#0F172A" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      );

    case "preset:tingvi-rich":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn("size-full select-none", className)}
        >
          <rect width="120" height="120" fill="url(#tv_rich_bg)" />
          <defs>
            <linearGradient id="tv_rich_bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FDE047" />
              <stop offset="1" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* Ngôi sao lấp lánh */}
          <path d="M22 24L24.5 30L30.5 32.5L24.5 35L22 41L19.5 35L13.5 32.5L19.5 30L22 24Z" fill="#FFFFFF" />
          <path d="M98 22L100 26.5L104.5 28.5L100 30.5L98 35L96 30.5L91.5 28.5L96 26.5L98 22Z" fill="#FFFFFF" />
          {/* Vương miện vàng */}
          <path d="M40 39L36 22L50 30L60 17L70 30L84 22L80 39H40Z" fill="#FEF08A" stroke="#B45309" strokeWidth="3" strokeLinejoin="round" />
          {/* Thân ví xanh */}
          <rect x="20" y="40" width="76" height="58" rx="20" fill="#047857" />
          <rect x="18" y="44" width="78" height="54" rx="19" fill="#10B981" stroke="#047857" strokeWidth="3.5" />
          <rect x="82" y="61" width="22" height="19" rx="9.5" fill="#F59E0B" stroke="#B45309" strokeWidth="3" />
          <circle cx="92" cy="70.5" r="4" fill="#FEF9C3" />
          {/* Mắt ngôi sao rủng rỉnh */}
          <path d="M42 62L44 67L49 69L44 71L42 76L40 71L35 69L40 67L42 62Z" fill="#FEF08A" stroke="#0F172A" strokeWidth="1.6" />
          <path d="M68 62L70 67L75 69L70 71L68 76L66 71L61 69L66 67L68 62Z" fill="#FEF08A" stroke="#0F172A" strokeWidth="1.6" />
          <path d="M47 80C50.5 86 59.5 86 63 80" stroke="#0F172A" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      );

    case "preset:tingvi-sleepy":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn("size-full select-none", className)}
        >
          <rect width="120" height="120" fill="url(#tv_sleep_bg)" />
          <defs>
            <linearGradient id="tv_sleep_bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop stopColor="#8B5CF6" />
              <stop offset="1" stopColor="#312E81" />
            </linearGradient>
          </defs>
          {/* Chữ Zzz */}
          <text x="86" y="34" fill="#E0E7FF" fontSize="15" fontWeight="900">Z</text>
          <text x="97" y="24" fill="#C7D2FE" fontSize="11" fontWeight="900">z</text>
          {/* Trăng khuyết nhỏ */}
          <circle cx="24" cy="26" r="8" fill="#FEF08A" />
          <circle cx="28" cy="23" r="7" fill="#7C3AED" />
          {/* Mũ ngủ */}
          <path d="M36 42C44 22 66 20 82 36L88 44H34L36 42Z" fill="#F472B6" stroke="#9D174D" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="88" cy="36" r="6" fill="#FFFFFF" stroke="#9D174D" strokeWidth="2.5" />
          {/* Thân ví */}
          <rect x="20" y="42" width="76" height="56" rx="20" fill="#047857" />
          <rect x="18" y="46" width="78" height="52" rx="19" fill="#34D399" stroke="#047857" strokeWidth="3.5" />
          <rect x="82" y="63" width="22" height="18" rx="9" fill="#A78BFA" stroke="#5B21B6" strokeWidth="3" />
          {/* Mắt nhắm ngủ êm */}
          <path d="M37 70C39.5 74 44.5 74 47 70" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M62 70C64.5 74 69.5 74 72 70" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="34" cy="76" rx="4.5" ry="2.6" fill="#FB7185" fillOpacity="0.65" />
          <ellipse cx="75" cy="76" rx="4.5" ry="2.6" fill="#FB7185" fillOpacity="0.65" />
          <circle cx="55" cy="82" r="3.6" fill="#064E3B" />
        </svg>
      );

    case "preset:tingvi-fire":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn("size-full select-none", className)}
        >
          <rect width="120" height="120" fill="url(#tv_fire_bg)" />
          <defs>
            <linearGradient id="tv_fire_bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FB923C" />
              <stop offset="1" stopColor="#F43F5E" />
            </linearGradient>
          </defs>
          {/* Ngọn lửa trên đỉnh đầu */}
          <path
            d="M60 12C65 21 73 24 72 34C71.2 40 66 44 60 44C54 44 48.8 40 48 34C47 26 53 20 56 16C57 20 59 17 60 12Z"
            fill="#FACC15"
            stroke="#C2410C"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M60 24C63 29 66 31 65.5 36C65 39 62.5 41 60 41C57.5 41 55 39 54.5 36C54 32 57 28 60 24Z"
            fill="#FEF9C3"
          />
          {/* Thân ví */}
          <rect x="20" y="40" width="76" height="58" rx="20" fill="#047857" />
          <rect x="18" y="44" width="78" height="54" rx="19" fill="#10B981" stroke="#047857" strokeWidth="3.5" />
          {/* Băng đô quyết tâm */}
          <rect x="20" y="51" width="74" height="10" rx="5" fill="#EF4444" stroke="#991B1B" strokeWidth="2.5" />
          <circle cx="57" cy="56" r="4" fill="#FEF08A" />
          <rect x="82" y="64" width="22" height="19" rx="9.5" fill="#FACC15" stroke="#B45309" strokeWidth="3" />
          {/* Mắt hừng hực khí thế */}
          <circle cx="42" cy="72" r="4.6" fill="#0F172A" />
          <circle cx="43.5" cy="70.5" r="1.5" fill="#FFFFFF" />
          <circle cx="67" cy="72" r="4.6" fill="#0F172A" />
          <circle cx="68.5" cy="70.5" r="1.5" fill="#FFFFFF" />
          <path d="M46 82C50 87 60 87 64 82" stroke="#0F172A" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      );

    case "preset:tingvi-party":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn("size-full select-none", className)}
        >
          <rect width="120" height="120" fill="url(#tv_party_bg)" />
          <defs>
            <linearGradient id="tv_party_bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F472B6" />
              <stop offset="1" stopColor="#D946EF" />
            </linearGradient>
          </defs>
          {/* Pháo giấy nhiều màu */}
          <circle cx="22" cy="28" r="4.5" fill="#FEF08A" />
          <circle cx="98" cy="30" r="4.5" fill="#38BDF8" />
          <rect x="28" y="16" width="7" height="7" rx="2" transform="rotate(20 28 16)" fill="#34D399" />
          <rect x="86" y="16" width="7" height="7" rx="2" transform="rotate(-18 86 16)" fill="#FACC15" />
          {/* Nón sinh nhật tiệc tùng */}
          <path d="M44 41L59 14L74 41H44Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="59" cy="14" r="5" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2.2" />
          {/* Thân ví */}
          <rect x="20" y="40" width="76" height="58" rx="20" fill="#047857" />
          <rect x="18" y="44" width="78" height="54" rx="19" fill="#10B981" stroke="#047857" strokeWidth="3.5" />
          <rect x="82" y="62" width="22" height="19" rx="9.5" fill="#FACC15" stroke="#CA8A04" strokeWidth="3" />
          {/* Mắt cười híp ^ ^ */}
          <path d="M36 70C38.5 65 44.5 65 47 70" stroke="#0F172A" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M62 70C64.5 65 70.5 65 73 70" stroke="#0F172A" strokeWidth="3.8" strokeLinecap="round" />
          <ellipse cx="33" cy="76" rx="4.8" ry="2.8" fill="#FB7185" fillOpacity="0.8" />
          <ellipse cx="76" cy="76" rx="4.8" ry="2.8" fill="#FB7185" fillOpacity="0.8" />
          <path d="M46 78C50 86 60 86 64 78Z" fill="#BE185D" stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
      );

    case "preset:tingvi-classic":
    default:
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn("size-full select-none", className)}
        >
          <rect width="120" height="120" fill="url(#tv_classic_bg)" />
          <defs>
            <linearGradient id="tv_classic_bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop stopColor="#6EE7B7" />
              <stop offset="1" stopColor="#059669" />
            </linearGradient>
          </defs>
          {/* Tia sáng ting */}
          <path d="M60 11V18M40 16L44 21M80 16L76 21" stroke="#FEF08A" strokeWidth="3.8" strokeLinecap="round" />
          {/* Chuông vàng nhỏ */}
          <path d="M48 37C48 30.5 53.4 25 60 25C66.6 25 72 30.5 72 37V40H48V37Z" fill="#FACC15" stroke="#B45309" strokeWidth="2.8" />
          <rect x="45" y="38" width="30" height="5" rx="2.5" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />
          {/* Thân ví */}
          <rect x="20" y="42" width="76" height="56" rx="20" fill="#047857" />
          <rect x="18" y="46" width="78" height="52" rx="19" fill="#10B981" stroke="#047857" strokeWidth="3.5" />
          <rect x="82" y="63" width="22" height="19" rx="9.5" fill="#EC4899" stroke="#9D174D" strokeWidth="3" />
          <circle cx="92" cy="72.5" r="3.8" fill="#FEF08A" />
          {/* Mắt & nụ cười */}
          <circle cx="42" cy="70" r="4.6" fill="#0F172A" />
          <circle cx="43.5" cy="68.5" r="1.5" fill="#FFFFFF" />
          <circle cx="67" cy="70" r="4.6" fill="#0F172A" />
          <circle cx="68.5" cy="68.5" r="1.5" fill="#FFFFFF" />
          <ellipse cx="34" cy="77" rx="4.6" ry="2.6" fill="#FB7185" fillOpacity="0.75" />
          <ellipse cx="75" cy="77" rx="4.6" ry="2.6" fill="#FB7185" fillOpacity="0.75" />
          <path d="M47 79C50 84.5 59 84.5 62 79" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
  }
}
