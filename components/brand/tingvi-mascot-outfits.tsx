import * as React from "react";

/**
 * Các lớp phụ kiện SVG Chibi vẽ trực tiếp chuẩn khớp trên khung 128×128 của Bé Ví TingVí.
 * - Thân ví: x 22..100, y 46..101 (tâm x=61)
 * - Đôi mắt: trái (46, 70), phải (72, 70)
 * - Đỉnh đầu: y=46
 */

/** Lớp phụ kiện nằm phía SAU thân Bé Ví (VD: Cánh thiên thần nhỏ) */
export function MascotBackAccessorySvg({
  accessory,
}: {
  accessory?: string | null;
}) {
  if (accessory === "acc_wings") {
    return (
      <g>
        {/* Cánh trái */}
        <path
          d="M27 65C11 54 4 62 9 72C4 76 8 85 19 83C17 89 24 91 30 85Z"
          fill="#FFFFFF"
          stroke="#7DD3FC"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M15 72C19 72 23 73 26 75"
          stroke="#BAE6FD"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Cánh phải */}
        <path
          d="M95 65C111 54 118 62 113 72C118 76 114 85 103 83C105 89 98 91 92 85Z"
          fill="#FFFFFF"
          stroke="#7DD3FC"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M107 72C103 72 99 73 96 75"
          stroke="#BAE6FD"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    );
  }
  return null;
}

/** Lớp phụ kiện nằm phía TRƯỚC thân Bé Ví (Nơ, Khăn choàng, Tai nghe) */
export function MascotFrontAccessorySvg({
  accessory,
}: {
  accessory?: string | null;
}) {
  if (accessory === "acc_bow") {
    return (
      <g>
        {/* Nơ đỏ xinh ở góc trên trái đầu ví */}
        <path
          d="M36 48L24 41C21 46 22 52 26 55L36 48Z"
          fill="#F43F5E"
          stroke="#9F1239"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M36 48L47 41C50 46 49 52 45 55L36 48Z"
          fill="#F43F5E"
          stroke="#9F1239"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <circle
          cx="36"
          cy="48.5"
          r="4.2"
          fill="#FFE4EC"
          stroke="#9F1239"
          strokeWidth="2.6"
        />
      </g>
    );
  }

  if (accessory === "acc_scarf") {
    return (
      <g>
        {/* Đuôi khăn thả xuống */}
        <path
          d="M68 91H82L85 108L75 105L68 109V91Z"
          fill="#FB7185"
          stroke="#9F1239"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M71 99H82"
          stroke="#FEF3C7"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Vòng khăn quấn ấm áp */}
        <rect
          x="21"
          y="85"
          width="78"
          height="12"
          rx="6"
          fill="#F43F5E"
          stroke="#9F1239"
          strokeWidth="3"
        />
        <path
          d="M34 91H54M62 91H86"
          stroke="#FEF3C7"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="4 5"
        />
      </g>
    );
  }

  if (accessory === "acc_headphones") {
    return (
      <g>
        {/* Vòng tai nghe qua đỉnh đầu */}
        <path
          d="M21 66C21 37 40 27 61 27C82 27 101 37 101 66"
          stroke="#0284C7"
          strokeWidth="5.5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M30 42C40 31 50 28 61 28"
          stroke="#7DD3FC"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        {/* Chụp tai trái */}
        <rect
          x="13"
          y="59"
          width="13"
          height="22"
          rx="6.5"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="3"
        />
        <rect x="17" y="64" width="4" height="12" rx="2" fill="#FEF08A" />
        {/* Chụp tai phải */}
        <rect
          x="96"
          y="59"
          width="13"
          height="22"
          rx="6.5"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="3"
        />
        <rect x="101" y="64" width="4" height="12" rx="2" fill="#FEF08A" />
      </g>
    );
  }

  return null;
}

/** Lớp kính đeo mắt (4 mẫu) */
export function MascotEyewearSvg({ eyewear }: { eyewear?: string | null }) {
  if (eyewear === "eye_round") {
    return (
      <g>
        <circle
          cx="46"
          cy="70"
          r="10"
          fill="#E0F2FE"
          fillOpacity="0.35"
          stroke="#B45309"
          strokeWidth="3"
        />
        <circle
          cx="72"
          cy="70"
          r="10"
          fill="#E0F2FE"
          fillOpacity="0.35"
          stroke="#B45309"
          strokeWidth="3"
        />
        <path d="M56 70H62" stroke="#B45309" strokeWidth="3" strokeLinecap="round" />
        <path d="M36 69L25 67M82 69L94 67" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M41 65L44 63M67 65L70 63" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </g>
    );
  }

  if (eyewear === "eye_shades") {
    return (
      <g>
        <rect
          x="33"
          y="62"
          width="24"
          height="16"
          rx="7"
          fill="#0F172A"
          stroke="#1E293B"
          strokeWidth="2.6"
        />
        <rect
          x="61"
          y="62"
          width="24"
          height="16"
          rx="7"
          fill="#0F172A"
          stroke="#1E293B"
          strokeWidth="2.6"
        />
        <path d="M57 68H61" stroke="#0F172A" strokeWidth="3.2" />
        <path d="M33 67L24 65M85 67L94 65" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M38 66L44 66" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.7" />
        <path d="M66 66L72 66" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.7" />
      </g>
    );
  }

  if (eyewear === "eye_heart") {
    return (
      <g>
        <path
          d="M46 79C46 79 34 72 34 65.5C34 62 37 59.5 40.5 59.5C43 59.5 45 61 46 63C47 61 49 59.5 51.5 59.5C55 59.5 58 62 58 65.5C58 72 46 79 46 79Z"
          fill="#FB7185"
          fillOpacity="0.88"
          stroke="#BE123C"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M72 79C72 79 60 72 60 65.5C60 62 63 59.5 66.5 59.5C69 59.5 71 61 72 63C73 61 75 59.5 77.5 59.5C81 59.5 84 62 84 65.5C84 72 72 79 72 79Z"
          fill="#FB7185"
          fillOpacity="0.88"
          stroke="#BE123C"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M57 67H61" stroke="#BE123C" strokeWidth="2.8" />
        <circle cx="40" cy="65" r="2" fill="#FFF1F2" />
        <circle cx="66" cy="65" r="2" fill="#FFF1F2" />
      </g>
    );
  }

  if (eyewear === "eye_star") {
    return (
      <g>
        <path
          d="M46 57L49.5 64.5L57.5 65.5L51.5 71L53 79L46 75L39 79L40.5 71L34.5 65.5L42.5 64.5L46 57Z"
          fill="#FDE047"
          stroke="#CA8A04"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M72 57L75.5 64.5L83.5 65.5L77.5 71L79 79L72 75L65 79L66.5 71L60.5 65.5L68.5 64.5L72 57Z"
          fill="#FDE047"
          stroke="#CA8A04"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M55 68H63" stroke="#CA8A04" strokeWidth="3" />
      </g>
    );
  }

  return null;
}

/** Lớp mũ đội trên đỉnh đầu Bé Ví (5 mẫu) */
export function MascotHatSvg({ hat }: { hat?: string | null }) {
  if (hat === "hat_cap") {
    return (
      <g>
        {/* Chỏm mũ lưỡi trai xanh trời */}
        <path
          d="M34 49C34 31 46 21 61 21C76 21 88 31 88 49H34Z"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <circle cx="61" cy="20" r="3.5" fill="#FDE047" stroke="#0369A1" strokeWidth="2.2" />
        {/* Lưỡi trai nghiêng dễ thương */}
        <path
          d="M32 47H99C102 47 103 52 97 53H32C29 53 29 47 32 47Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (hat === "hat_strawberry") {
    return (
      <g>
        {/* Thân mũ len dâu tây hồng dâu */}
        <path
          d="M35 49C35 30 47 21 61 21C75 21 87 30 87 49H35Z"
          fill="#FB7185"
          stroke="#BE123C"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        {/* Hạt dâu trắng nhỏ xinh */}
        <circle cx="49" cy="34" r="1.8" fill="#FFF1F2" />
        <circle cx="61" cy="31" r="1.8" fill="#FFF1F2" />
        <circle cx="73" cy="35" r="1.8" fill="#FFF1F2" />
        <circle cx="55" cy="40" r="1.8" fill="#FFF1F2" />
        <circle cx="67" cy="40" r="1.8" fill="#FFF1F2" />
        {/* Lá xanh trên chóp mũ */}
        <path
          d="M61 21L53 15L58 21L61 13L64 21L69 15L61 21Z"
          fill="#34D399"
          stroke="#065F46"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Viền bo len kem */}
        <rect
          x="31"
          y="44"
          width="60"
          height="9"
          rx="4.5"
          fill="#FFF1F2"
          stroke="#BE123C"
          strokeWidth="3"
        />
      </g>
    );
  }

  if (hat === "hat_cat_ears") {
    return (
      <g>
        {/* Tai mèo trái */}
        <path
          d="M31 48L27 22L50 38Z"
          fill="#FFE4EC"
          stroke="#BE123C"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path d="M34 43L32 29L44 38Z" fill="#FDA4AF" />
        {/* Tai mèo phải */}
        <path
          d="M91 48L95 22L72 38Z"
          fill="#FFE4EC"
          stroke="#BE123C"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path d="M88 43L90 29L78 38Z" fill="#FDA4AF" />
      </g>
    );
  }

  if (hat === "hat_wizard") {
    return (
      <g>
        {/* Vành mũ rộng */}
        <ellipse
          cx="61"
          cy="48"
          rx="39"
          ry="8"
          fill="#7C3AED"
          stroke="#4C1D95"
          strokeWidth="3.4"
        />
        {/* Chóp mũ phù thủy cong dễ thương */}
        <path
          d="M39 46L56 12C62 9 72 13 77 20C68 20 67 27 72 35L83 46H39Z"
          fill="#8B5CF6"
          stroke="#4C1D95"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        {/* Dải ruy băng vàng + ngôi sao nhỏ */}
        <path d="M42 42H80" stroke="#FDE047" strokeWidth="4.2" strokeLinecap="round" />
        <path
          d="M58 26L59.8 30L64 31.5L59.8 33L58 37L56.2 33L52 31.5L56.2 30L58 26Z"
          fill="#FEF08A"
        />
      </g>
    );
  }

  if (hat === "hat_crown") {
    return (
      <g>
        <path
          d="M40 48L36 24L51 34L61 17L71 34L86 24L82 48H40Z"
          fill="#FDE047"
          stroke="#B45309"
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <circle cx="61" cy="38" r="4" fill="#F43F5E" />
        <circle cx="47" cy="40" r="2.8" fill="#38BDF8" />
        <circle cx="75" cy="40" r="2.8" fill="#10B981" />
      </g>
    );
  }

  return null;
}
