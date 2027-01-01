"use client";

import * as React from "react";
import { cn } from "cn";
import type { MascotEquipped } from "@/src/lib/mascot-items";
import type { MascotEmotion, MascotStageLevel } from "@/src/lib/mascot-evolution";
import {
  useOptionalMascotEquipped,
  useOptionalMascotStage,
} from "@/components/mascot/mascot-context";
import {
  MascotEvolutionBackSvg,
  MascotEvolutionFrontSvg,
} from "./tingvi-mascot-evolution-svg";
import {
  MascotBackAccessorySvg,
  MascotEyewearSvg,
  MascotFrontAccessorySvg,
  MascotHatSvg,
} from "./tingvi-mascot-outfits";

export type TingViMascotVariant =
  | "happy"
  | "alarm"
  | "sleepy"
  | "bell"
  | "king"
  | "piggy";

interface TingViMascotProps {
  variant?: TingViMascotVariant;
  /**
   * Bộ trang phục Bé Ví đang mặc:
   * - Truyền object `{ hat, eyewear, accessory }` để mặc thử / chỉ định cụ thể
   * - Truyền `null` để ẩn phụ kiện (VD: logo mini ở Header)
   * - Bỏ trống (`undefined`) -> tự động đọc bộ đồ người dùng đang mặc từ MascotContext!
   */
  equipped?: MascotEquipped | null;
  /** Cấp tiến hóa 1..5 (mặc định đọc tự động từ MascotContext trừ khi equipped===null) */
  evolutionStage?: MascotStageLevel | number | null;
  /** Trạng thái cảm xúc động của Bé Ví */
  emotion?: MascotEmotion | null;
  className?: string;
  animated?: boolean;
}

/**
 * Bộ Linh vật Chibi "Bé Ví TingVí" — nét vẽ bo tròn dày dễ thương,
 * mắt long lanh có điểm sáng, má ửng hồng pastel, tay chân mũm mĩm,
 * hỗ trợ 5 cấp bậc tiến hóa, 5 cảm xúc động và mặc trực tiếp phụ kiện Chibi.
 */
export function TingViMascot({
  variant = "happy",
  equipped,
  evolutionStage,
  emotion = null,
  className,
  animated = false,
}: TingViMascotProps) {
  const ctxEquipped = useOptionalMascotEquipped();
  const ctxStage = useOptionalMascotStage();
  const activeOutfit: MascotEquipped | null =
    equipped === null ? null : (equipped ?? ctxEquipped);
  const activeStage: number | null =
    equipped === null
      ? null
      : evolutionStage !== undefined
        ? evolutionStage
        : ctxStage;

  const hasCustomHat = Boolean(activeOutfit?.hat);
  const hasCustomEyewear = Boolean(activeOutfit?.eyewear);
  const hasEvolutionHeadgear = activeStage !== null && activeStage >= 2;
  const animClass =
    emotion === "excited"
      ? "animate-bounce"
      : animated
        ? "animate-float"
        : "";

  /* ================= 1. ALARM: Bé Ví hoảng hốt ôm đầu cầm loa nhỏ ================= */
  if (variant === "alarm") {
    return (
      <svg
        viewBox="0 0 132 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", animClass, className)}
      >
        <MascotBackAccessorySvg accessory={activeOutfit?.accessory} />

        {/* Sóng âm dễ thương */}
        <path
          d="M111 45L122 39M114 56H126M110 67L120 73"
          stroke="#F43F5E"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        {!hasCustomHat && (
          <>
            <path d="M58 12V24" stroke="#F43F5E" strokeWidth="4.8" strokeLinecap="round" />
            <circle cx="58" cy="31.5" r="3" fill="#F43F5E" />
          </>
        )}

        {/* Bóng mềm */}
        <ellipse cx="58" cy="117" rx="34" ry="5.5" fill="#1E293B" fillOpacity="0.1" />

        {/* Chân ngắn mũm mĩm */}
        <rect x="38" y="96" width="12" height="15" rx="6" fill="#E11D48" stroke="#9F1239" strokeWidth="3.4" />
        <rect x="66" y="96" width="12" height="15" rx="6" fill="#E11D48" stroke="#9F1239" strokeWidth="3.4" />

        {/* Tay trái giơ lên ôm đầu */}
        <path d="M23 64C12 58 11 46 21 42" stroke="#9F1239" strokeWidth="11" strokeLinecap="round" />
        <path d="M23 64C12 58 11 46 21 42" stroke="#FB7185" strokeWidth="5" strokeLinecap="round" />

        {/* Thân ví đỏ dâu pastel mũm mĩm */}
        <rect x="21" y="42" width="74" height="60" rx="26" fill="#BE123C" />
        <rect
          x="18"
          y="45"
          width="78"
          height="56"
          rx="25"
          fill="#FB7185"
          stroke="#9F1239"
          strokeWidth="3.8"
        />
        <ellipse cx="44" cy="54" rx="14" ry="4" fill="#FFE4E6" fillOpacity="0.7" />

        {/* Loa mini cầm tay bên phải */}
        <path
          d="M86 58L107 45V69L86 63V58Z"
          fill="#FDE047"
          stroke="#B45309"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <rect x="81" y="55" width="9" height="11" rx="4" fill="#FB923C" stroke="#B45309" strokeWidth="2.8" />
        <path d="M88 65L91 76" stroke="#B45309" strokeWidth="4.2" strokeLinecap="round" />

        {/* Mắt tròn xoe long lanh */}
        <circle cx="42" cy="70" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
        <circle cx="43.5" cy="70" r="3.4" fill="#1E293B" />
        <circle cx="44.8" cy="68.4" r="1.3" fill="#FFFFFF" />

        <circle cx="66" cy="70" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
        <circle cx="67.5" cy="70" r="3.4" fill="#1E293B" />
        <circle cx="68.8" cy="68.4" r="1.3" fill="#FFFFFF" />

        {/* Má ửng hồng */}
        <ellipse cx="32" cy="79" rx="5.5" ry="3.2" fill="#FDA4AF" />
        <ellipse cx="76" cy="79" rx="5.5" ry="3.2" fill="#FDA4AF" />

        {/* Miệng chữ O nhỏ dễ thương */}
        <ellipse cx="54" cy="84" rx="5.2" ry="6" fill="#881337" stroke="#1E293B" strokeWidth="3" />

        <g transform="translate(-4, 0)">
          <MascotEvolutionFrontSvg
            stage={activeStage}
            emotion={emotion}
            hasCustomHat={hasCustomHat}
            hasCustomEyewear={hasCustomEyewear}
          />
          <MascotFrontAccessorySvg accessory={activeOutfit?.accessory} />
          <MascotEyewearSvg eyewear={activeOutfit?.eyewear} />
          <MascotHatSvg hat={activeOutfit?.hat} />
        </g>
      </svg>
    );
  }

  /* ================= 2. SLEEPY: Bé Ví đội mũ ngủ ôm gối ================= */
  if (variant === "sleepy") {
    return (
      <svg
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", animClass, className)}
      >
        <text x="90" y="34" fill="#A78BFA" fontSize="15" fontWeight="900">
          z
        </text>
        <text x="102" y="23" fill="#C4B5FD" fontSize="19" fontWeight="900">
          Z
        </text>
        <path
          d="M24 27L26 32L31 34L26 36L24 41L22 36L17 34L22 32L24 27Z"
          fill="#FDE047"
        />

        <ellipse cx="64" cy="117" rx="35" ry="5.5" fill="#1E293B" fillOpacity="0.1" />
        <rect x="43" y="97" width="12" height="14" rx="6" fill="#34D399" stroke="#065F46" strokeWidth="3.4" />
        <rect x="73" y="97" width="12" height="14" rx="6" fill="#34D399" stroke="#065F46" strokeWidth="3.4" />

        <rect x="27" y="45" width="74" height="58" rx="25" fill="#059669" />
        <rect
          x="24"
          y="48"
          width="78"
          height="55"
          rx="24"
          fill="#34D399"
          stroke="#065F46"
          strokeWidth="3.8"
        />

        <path
          d="M34 50C38 28 60 18 82 28C72 34 70 42 74 49L34 50Z"
          fill="#8B5CF6"
          stroke="#5B21B6"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <rect
          x="30"
          y="44"
          width="48"
          height="10"
          rx="5"
          fill="#EDE9FE"
          stroke="#5B21B6"
          strokeWidth="3"
        />
        <circle cx="85" cy="28" r="7.5" fill="#FFFDF9" stroke="#5B21B6" strokeWidth="3" />

        <path d="M44 73C46.5 76.5 51.5 76.5 54 73" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M72 73C74.5 76.5 79.5 76.5 82 73" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />

        <ellipse cx="38" cy="80" rx="6" ry="3.4" fill="#FDA4AF" fillOpacity="0.85" />
        <ellipse cx="88" cy="80" rx="6" ry="3.4" fill="#FDA4AF" fillOpacity="0.85" />

        <path d="M59 81C61 83.8 65 83.8 67 81" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />

        <rect x="45" y="85" width="38" height="21" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="3.2" />
        <circle cx="46" cy="94" r="6" fill="#34D399" stroke="#065F46" strokeWidth="3" />
        <circle cx="82" cy="94" r="6" fill="#34D399" stroke="#065F46" strokeWidth="3" />
      </svg>
    );
  }

  /* ================= 3. BELL: Bé Ví ôm chuông vàng ================= */
  if (variant === "bell") {
    return (
      <svg
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", animClass, className)}
      >
        <MascotBackAccessorySvg accessory={activeOutfit?.accessory} />

        <path
          d="M21 48C16 54 16 62 21 68M107 48C112 54 112 62 107 68"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M32 22L34.5 27.5L40 30L34.5 32.5L32 38L29.5 32.5L24 30L29.5 27.5L32 22Z"
          fill="#FB7185"
        />
        <circle cx="96" cy="28" r="4" fill="#38BDF8" />

        <ellipse cx="64" cy="117" rx="35" ry="5.5" fill="#1E293B" fillOpacity="0.1" />
        <rect x="43" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />
        <rect x="73" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />

        <rect x="27" y="38" width="74" height="62" rx="26" fill="#047857" />
        <rect
          x="24"
          y="41"
          width="78"
          height="59"
          rx="25"
          fill="#10B981"
          stroke="#065F46"
          strokeWidth="3.8"
        />
        <ellipse cx="50" cy="50" rx="15" ry="4" fill="#A7F3D0" fillOpacity="0.65" />

        <rect x="90" y="58" width="19" height="17" rx="8.5" fill="#FB7185" stroke="#9F1239" strokeWidth="3.2" />

        <circle cx="48" cy="64" r="5.6" fill="#1E293B" />
        <circle cx="50" cy="62" r="2.1" fill="#FFFFFF" />
        <circle cx="46.2" cy="65.8" r="1" fill="#FFFFFF" />

        <circle cx="78" cy="64" r="5.6" fill="#1E293B" />
        <circle cx="80" cy="62" r="2.1" fill="#FFFFFF" />
        <circle cx="76.2" cy="65.8" r="1" fill="#FFFFFF" />

        <ellipse cx="38" cy="71" rx="5.8" ry="3.3" fill="#FDA4AF" fillOpacity="0.9" />
        <ellipse cx="88" cy="71" rx="5.8" ry="3.3" fill="#FDA4AF" fillOpacity="0.9" />
        <path d="M58 70C60.5 73.5 65.5 73.5 68 70" stroke="#1E293B" strokeWidth="3.3" strokeLinecap="round" />

        <circle cx="63" cy="78" r="3.8" fill="#D97706" />
        <path
          d="M49 95C49 86.5 55.3 80 63 80C70.7 80 77 86.5 77 95V99H49V95Z"
          fill="#FDE047"
          stroke="#B45309"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <rect x="45" y="96.5" width="36" height="6.5" rx="3.2" fill="#F59E0B" stroke="#92400E" strokeWidth="2.8" />
        <circle cx="63" cy="105" r="3.8" fill="#D97706" />
        <circle cx="46" cy="91" r="6" fill="#10B981" stroke="#065F46" strokeWidth="3" />
        <circle cx="80" cy="91" r="6" fill="#10B981" stroke="#065F46" strokeWidth="3" />

        <g transform="translate(2, -5)">
          <MascotEyewearSvg eyewear={activeOutfit?.eyewear} />
          <MascotHatSvg hat={activeOutfit?.hat} />
        </g>
      </svg>
    );
  }

  /* ================= 4. KING: Bé Ví đội vương miện lấp lánh ================= */
  if (variant === "king") {
    return (
      <svg
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", animClass, className)}
      >
        <MascotBackAccessorySvg accessory={activeOutfit?.accessory} />

        <path
          d="M22 28L25 34L31 37L25 40L22 46L19 40L13 37L19 34L22 28Z"
          fill="#FACC15"
        />
        <path
          d="M107 24L109.5 29.5L115 32L109.5 34.5L107 40L104.5 34.5L99 32L104.5 29.5L107 24Z"
          fill="#FB7185"
        />

        <path
          d="M42 43L38 22L53 31L64 16L75 31L90 22L86 43H42Z"
          fill="#FDE047"
          stroke="#B45309"
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <circle cx="64" cy="34" r="4" fill="#F43F5E" />
        <circle cx="49" cy="36" r="2.8" fill="#38BDF8" />
        <circle cx="79" cy="36" r="2.8" fill="#10B981" />

        <ellipse cx="64" cy="117" rx="35" ry="5.5" fill="#1E293B" fillOpacity="0.1" />
        <rect x="43" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />
        <rect x="73" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />

        <path d="M26 70C14 66 13 54 22 51" stroke="#065F46" strokeWidth="11" strokeLinecap="round" />
        <path d="M26 70C14 66 13 54 22 51" stroke="#10B981" strokeWidth="5" strokeLinecap="round" />

        <rect x="27" y="42" width="74" height="58" rx="25" fill="#047857" />
        <rect
          x="24"
          y="45"
          width="78"
          height="55"
          rx="24"
          fill="#10B981"
          stroke="#065F46"
          strokeWidth="3.8"
        />
        <ellipse cx="50" cy="54" rx="15" ry="4" fill="#A7F3D0" fillOpacity="0.65" />

        <rect x="88" y="63" width="22" height="19" rx="9.5" fill="#F59E0B" stroke="#92400E" strokeWidth="3.4" />
        <circle cx="98" cy="72.5" r="4" fill="#FEF9C3" />

        <circle cx="48" cy="69" r="5.8" fill="#1E293B" />
        <circle cx="50" cy="67" r="2.2" fill="#FFFFFF" />
        <circle cx="46.2" cy="71" r="1.1" fill="#FDE047" />

        <circle cx="76" cy="69" r="5.8" fill="#1E293B" />
        <circle cx="78" cy="67" r="2.2" fill="#FFFFFF" />
        <circle cx="74.2" cy="71" r="1.1" fill="#FDE047" />

        <ellipse cx="37" cy="77" rx="5.8" ry="3.3" fill="#FDA4AF" fillOpacity="0.9" />
        <ellipse cx="87" cy="77" rx="5.8" ry="3.3" fill="#FDA4AF" fillOpacity="0.9" />
        <path d="M54 78C57 84 67 84 70 78" stroke="#1E293B" strokeWidth="3.6" strokeLinecap="round" />

        <g transform="translate(2, -1)">
          <MascotFrontAccessorySvg accessory={activeOutfit?.accessory} />
          <MascotEyewearSvg eyewear={activeOutfit?.eyewear} />
        </g>
      </svg>
    );
  }

  /* ================= 5. PIGGY: Bé Ví ôm đồng xu vàng ================= */
  if (variant === "piggy") {
    return (
      <svg
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", animClass, className)}
      >
        <MascotBackAccessorySvg accessory={activeOutfit?.accessory} />

        <path
          d="M25 25L27.5 30.5L33 33L27.5 35.5L25 41L22.5 35.5L17 33L22.5 30.5L25 25Z"
          fill="#FACC15"
        />
        <circle cx="101" cy="30" r="4.5" fill="#F472B6" />

        <ellipse cx="64" cy="117" rx="35" ry="5.5" fill="#1E293B" fillOpacity="0.1" />
        <rect x="43" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />
        <rect x="73" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />

        <rect x="27" y="38" width="74" height="62" rx="26" fill="#047857" />
        <rect
          x="24"
          y="41"
          width="78"
          height="59"
          rx="25"
          fill="#10B981"
          stroke="#065F46"
          strokeWidth="3.8"
        />
        <ellipse cx="50" cy="50" rx="15" ry="4" fill="#A7F3D0" fillOpacity="0.65" />

        <path d="M42 64C44.5 59.5 50.5 59.5 53 64" stroke="#1E293B" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M73 64C75.5 59.5 81.5 59.5 84 64" stroke="#1E293B" strokeWidth="3.8" strokeLinecap="round" />

        <ellipse cx="37" cy="70" rx="6" ry="3.4" fill="#FDA4AF" fillOpacity="0.92" />
        <ellipse cx="89" cy="70" rx="6" ry="3.4" fill="#FDA4AF" fillOpacity="0.92" />
        <path d="M58 69C60.5 72.5 65.5 72.5 68 69" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />

        <circle cx="63" cy="91" r="16.5" fill="#FDE047" stroke="#B45309" strokeWidth="3.6" />
        <circle cx="63" cy="91" r="11.5" fill="#FACC15" stroke="#D97706" strokeWidth="2" />
        <text x="63" y="96.5" textAnchor="middle" fill="#92400E" fontSize="16" fontWeight="900">
          ₫
        </text>
        <circle cx="46" cy="90" r="6" fill="#10B981" stroke="#065F46" strokeWidth="3" />
        <circle cx="80" cy="90" r="6" fill="#10B981" stroke="#065F46" strokeWidth="3" />

        <g transform="translate(2, -5)">
          <MascotEyewearSvg eyewear={activeOutfit?.eyewear} />
          <MascotHatSvg hat={activeOutfit?.hat} />
        </g>
      </svg>
    );
  }

  /* ================= 6. HAPPY (mặc định): Bé Ví cười rạng rỡ giơ tay chào ================= */
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", animClass, className)}
    >
      <MascotEvolutionBackSvg stage={activeStage} emotion={emotion} />
      <MascotBackAccessorySvg accessory={activeOutfit?.accessory} />

      {/* Nếu chưa đội mũ riêng & chưa lên cấp có mũ -> hiện chuông vàng + tia sáng mặc định */}
      {!hasCustomHat && !hasEvolutionHeadgear && (
        <>
          <path
            d="M36 23L28 17M88 23L96 17M62 8V14"
            stroke="#F59E0B"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="62" cy="19.5" r="4.2" fill="#F59E0B" />
          <path
            d="M49 36C49 28.8 54.8 23 62 23C69.2 23 75 28.8 75 36V40H49V36Z"
            fill="#FDE047"
            stroke="#D97706"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          <rect
            x="45.5"
            y="37.5"
            width="33"
            height="6"
            rx="3"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="2.6"
          />
        </>
      )}

      {/* Ngôi sao hồng dâu lấp lánh */}
      <path
        d="M21 38L23.5 43.5L29 46L23.5 48.5L21 54L18.5 48.5L13 46L18.5 43.5L21 38Z"
        fill="#FB7185"
      />

      {/* Bóng mềm */}
      <ellipse cx="62" cy="117" rx="34" ry="5.5" fill="#1E293B" fillOpacity="0.1" />

      {/* Đôi chân ngắn mũm mĩm */}
      <rect x="42" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />
      <rect x="70" y="96" width="12" height="15" rx="6" fill="#10B981" stroke="#065F46" strokeWidth="3.4" />

      {/* Tay trái giơ lên vẫy chào dễ thương */}
      <path d="M24 72C12 68 11 56 20 53" stroke="#065F46" strokeWidth="11" strokeLinecap="round" />
      <path d="M24 72C12 68 11 56 20 53" stroke="#10B981" strokeWidth="5" strokeLinecap="round" />

      {/* Nắp sau ví */}
      <rect x="25" y="43" width="74" height="58" rx="25" fill="#047857" />

      {/* Thân ví Chibi xanh ngọc bo tròn mềm */}
      <rect
        x="22"
        y="46"
        width="78"
        height="55"
        rx="24"
        fill="#10B981"
        stroke="#065F46"
        strokeWidth="3.8"
      />
      <ellipse cx="48" cy="55" rx="15" ry="4" fill="#A7F3D0" fillOpacity="0.7" />

      {/* Quai cài hồng dâu pastel */}
      <rect
        x="85"
        y="64"
        width="23"
        height="19"
        rx="9.5"
        fill="#FB7185"
        stroke="#9F1239"
        strokeWidth="3.4"
      />
      <circle cx="95" cy="73.5" r="4.2" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2" />

      {/* Đôi mắt Chibi long lanh 2 điểm sáng */}
      <circle cx="46" cy="70" r="5.6" fill="#1E293B" />
      <circle cx="48" cy="68" r="2.1" fill="#FFFFFF" />
      <circle cx="44.2" cy="71.8" r="1" fill="#FFFFFF" />

      <circle cx="72" cy="70" r="5.6" fill="#1E293B" />
      <circle cx="74" cy="68" r="2.1" fill="#FFFFFF" />
      <circle cx="70.2" cy="71.8" r="1" fill="#FFFFFF" />

      {/* Hai má ửng hồng pastel */}
      <ellipse cx="36.5" cy="78" rx="5.8" ry="3.4" fill="#FDA4AF" fillOpacity="0.92" />
      <ellipse cx="81.5" cy="78" rx="5.8" ry="3.4" fill="#FDA4AF" fillOpacity="0.92" />

      {/* Nụ cười tươi + lưỡi hồng nhỏ xíu */}
      <path d="M52 79C54.8 84.5 63.2 84.5 66 79" stroke="#1E293B" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M56.5 82.4C58.2 84 59.8 84 61.5 82.4" stroke="#FB7185" strokeWidth="2.4" strokeLinecap="round" />

      {/* Lớp tiến hóa + cảm xúc + trang phục Chibi mặc trực tiếp lên Bé Ví */}
      <MascotEvolutionFrontSvg
        stage={activeStage}
        emotion={emotion}
        hasCustomHat={hasCustomHat}
        hasCustomEyewear={hasCustomEyewear}
      />
      <MascotFrontAccessorySvg accessory={activeOutfit?.accessory} />
      <MascotEyewearSvg eyewear={activeOutfit?.eyewear} />
      <MascotHatSvg hat={activeOutfit?.hat} />
    </svg>
  );
}

interface TingViLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  className?: string;
}

export function TingViLogo({
  size = "md",
  showTagline = false,
  className,
}: TingViLogoProps) {
  const mascotSize =
    size === "sm" ? "size-9" : size === "lg" ? "size-14" : "size-10";
  const textSize =
    size === "sm" ? "text-lg" : size === "lg" ? "text-3xl" : "text-xl";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div className="flex shrink-0 items-center justify-center rounded-2xl bg-[#E8FBF3] p-1 ring-2 ring-emerald-200/80 dark:bg-emerald-950/50 dark:ring-emerald-800">
        <TingViMascot equipped={null} className={mascotSize} />
      </div>
      <div className="leading-tight">
        <p className={cn("font-black tracking-tight text-foreground", textSize)}>
          Ting<span className="text-primary">Ví</span>
        </p>
        {showTagline && (
          <p className="text-[11px] font-bold text-muted-foreground">
            Nhắc kịp hạn, ví luôn an toàn
          </p>
        )}
      </div>
    </div>
  );
}
