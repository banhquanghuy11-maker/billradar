import * as React from "react";
import { cn } from "cn";

interface TingViMascotProps {
  className?: string;
  animated?: boolean;
}

/**
 * Linh vật SVG TingVí: chiếc ví xanh tươi cười rạng rỡ với chiếc chuông vàng
 * và tia sáng "ting!" lấp lánh phía trên.
 */
export function TingViMascot({
  className,
  animated = false,
}: TingViMascotProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(
        "select-none",
        animated && "animate-[tingvi-float_3.2s_ease-in-out_infinite]",
        className
      )}
    >
      {/* Tia sáng "ting!" hai bên chuông */}
      <path
        d="M36 22L28 16M40 31L30 30M84 22L92 16M80 31L90 30"
        stroke="#F59E0B"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M60 8V14"
        stroke="#F59E0B"
        strokeWidth="4.2"
        strokeLinecap="round"
      />

      {/* Ngôi sao nhỏ lấp lánh góc trái trên */}
      <path
        d="M21 39L23 44L28 46L23 48L21 53L19 48L14 46L19 44L21 39Z"
        fill="#EC4899"
      />

      {/* Chiếc chuông vàng "Ting" đội trên ví */}
      <circle cx="60" cy="20" r="4.5" fill="#F59E0B" />
      <path
        d="M47 36C47 28.5 52.8 22.5 60 22.5C67.2 22.5 73 28.5 73 36V40H47V36Z"
        fill="#FACC15"
        stroke="#D97706"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <rect
        x="43.5"
        y="37.5"
        width="33"
        height="6"
        rx="3"
        fill="#F59E0B"
        stroke="#B45309"
        strokeWidth="2.5"
      />
      {/* Điểm bóng sáng trên chuông */}
      <path
        d="M53.5 29.5C54.8 27.6 56.8 26.6 58.8 26.4"
        stroke="#FEF9C3"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Bóng mềm dưới thân ví */}
      <ellipse cx="60" cy="109" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.1" />

      {/* Nắp sau của ví (tạo chiều sâu) */}
      <rect
        x="21"
        y="43"
        width="74"
        height="58"
        rx="20"
        fill="#047857"
      />

      {/* Thân ví chính màu xanh lá tươi nổi khối */}
      <rect
        x="18"
        y="47"
        width="78"
        height="54"
        rx="19"
        fill="#10B981"
        stroke="#047857"
        strokeWidth="3.6"
      />

      {/* Mảng sáng mềm phía trên thân ví */}
      <path
        d="M32 52.5H82C86.5 52.5 90 55.5 90.8 59.5C86 56.8 82.5 56 78 56H35C30 56 26.5 57.5 23.2 59.5C24 55.5 27.5 52.5 32 52.5Z"
        fill="#6EE7B7"
        fillOpacity="0.65"
      />

      {/* Đường chỉ khâu trang trí */}
      <path
        d="M30 94H82"
        stroke="#059669"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray="4 6"
      />

      {/* Quai cài ví màu hồng tím kiểu MoMo */}
      <rect
        x="79"
        y="65"
        width="25"
        height="20"
        rx="10"
        fill="#EC4899"
        stroke="#9D174D"
        strokeWidth="3.4"
      />
      {/* Cúc tròn vàng trên quai ví */}
      <circle
        cx="90"
        cy="75"
        r="4.5"
        fill="#FEF08A"
        stroke="#CA8A04"
        strokeWidth="2"
      />

      {/* Gương mặt cười tươi đáng yêu */}
      {/* Mắt trái */}
      <circle cx="43" cy="71" r="5" fill="#0F172A" />
      <circle cx="44.8" cy="69.2" r="1.8" fill="#FFFFFF" />

      {/* Mắt phải */}
      <circle cx="67" cy="71" r="5" fill="#0F172A" />
      <circle cx="68.8" cy="69.2" r="1.8" fill="#FFFFFF" />

      {/* Má hồng */}
      <ellipse cx="34.5" cy="78" rx="5.2" ry="3.2" fill="#FB7185" fillOpacity="0.7" />
      <ellipse cx="75.5" cy="78" rx="5.2" ry="3.2" fill="#FB7185" fillOpacity="0.7" />

      {/* Miệng cười tươi */}
      <path
        d="M48 79.5C50.2 84.5 59.8 84.5 62 79.5"
        stroke="#0F172A"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {/* Lưỡi hồng nhỏ xíu */}
      <path
        d="M52.5 82.8C54.2 84.3 55.8 84.3 57.5 82.8"
        stroke="#FB7185"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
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
      <div className="flex shrink-0 items-center justify-center rounded-2xl bg-emerald-50 p-1 ring-2 ring-emerald-200/80 dark:bg-emerald-950/50 dark:ring-emerald-800">
        <TingViMascot className={mascotSize} />
      </div>
      <div className="leading-tight">
        <p
          className={cn(
            "font-black tracking-tight text-foreground",
            textSize
          )}
        >
          Ting<span className="text-primary">Ví</span>
        </p>
        {showTagline && (
          <p className="text-[11px] font-semibold text-muted-foreground">
            Nhắc kịp hạn, ví luôn an toàn
          </p>
        )}
      </div>
    </div>
  );
}
