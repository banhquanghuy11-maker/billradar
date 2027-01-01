import * as React from "react";
import type { MascotEmotion, MascotStageLevel } from "@/src/lib/mascot-evolution";

/**
 * Lớp nền tiến hóa phía SAU thân Bé Ví (khung 128×128).
 * - Cấp 3 (Kỵ Sĩ Giữ Tiền): Áo choàng đỏ san hô tung bay
 * - Cấp 5 (Đại Gia TingVí): Hào quang vàng kim rực rỡ + sao lấp lánh
 * - Cảm xúc sparkling (Streak >= 7): Vòng sao kỷ luật
 */
export function MascotEvolutionBackSvg({
  stage,
  emotion,
}: {
  stage?: MascotStageLevel | number | null;
  emotion?: MascotEmotion | null;
}) {
  return (
    <g>
      {stage === 5 && (
        <g>
          <circle
            cx="62"
            cy="68"
            r="49"
            fill="#FEF08A"
            fillOpacity="0.28"
            stroke="#FACC15"
            strokeWidth="2.2"
            strokeDasharray="6 6"
          />
          <circle cx="62" cy="68" r="38" fill="#FDE047" fillOpacity="0.18" />
          <path
            d="M15 26L17.5 31.5L23 34L17.5 36.5L15 42L12.5 36.5L7 34L12.5 31.5L15 26Z"
            fill="#FACC15"
          />
          <path
            d="M111 26L113.5 31L118.5 33.5L113.5 36L111 41L108.5 36L103.5 33.5L108.5 31L111 26Z"
            fill="#F59E0B"
          />
        </g>
      )}

      {stage === 3 && (
        <g>
          {/* Áo choàng Kỵ Sĩ Giữ Tiền */}
          <path
            d="M27 56C14 66 10 86 16 104C27 101 34 103 42 99V58L27 56Z"
            fill="#F43F5E"
            stroke="#9F1239"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M97 56C110 66 114 86 108 104C97 101 90 103 82 99V58L97 56Z"
            fill="#F43F5E"
            stroke="#9F1239"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {emotion === "sparkling" && stage !== 5 && (
        <g>
          <path
            d="M16 32L18 36.5L22.5 38.5L18 40.5L16 45L14 40.5L9.5 38.5L14 36.5L16 32Z"
            fill="#FACC15"
          />
          <path
            d="M108 36L110 40L114 42L110 44L108 48L106 44L102 42L106 40L108 36Z"
            fill="#34D399"
          />
        </g>
      )}
    </g>
  );
}

/**
 * Lớp chi tiết tiến hóa & cảm xúc phía TRƯỚC thân Bé Ví (khung 128×128).
 * Tự nhường chỗ nếu người dùng đang chủ động mặc mũ/kính riêng trong Tủ đồ.
 */
export function MascotEvolutionFrontSvg({
  stage,
  emotion,
  hasCustomHat = false,
  hasCustomEyewear = false,
}: {
  stage?: MascotStageLevel | number | null;
  emotion?: MascotEmotion | null;
  hasCustomHat?: boolean;
  hasCustomEyewear?: boolean;
}) {
  return (
    <g>
      {/* CẤP 1: Bé Ví Tập Sự — Băng đô dễ thương */}
      {stage === 1 && !hasCustomHat && (
        <g>
          <rect
            x="24"
            y="50"
            width="74"
            height="7.5"
            rx="3.75"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="2.4"
          />
          <circle cx="88" cy="53.5" r="4" fill="#FFE4EC" stroke="#9F1239" strokeWidth="2.2" />
          <path d="M92 52L100 47M92 55L101 58" stroke="#FB7185" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      )}

      {/* CẤP 2: Thợ Săn Tiết Kiệm — Mũ nồi + Kính tròn thông thái */}
      {stage === 2 && (
        <g>
          {!hasCustomHat && (
            <g>
              <path
                d="M31 49C32 33 49 25 68 28C82 30 92 37 90 48H31Z"
                fill="#0EA5E9"
                stroke="#0369A1"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path d="M62 27L65 21" stroke="#0369A1" strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="48" cy="39" r="3.2" fill="#FEF08A" />
            </g>
          )}
          {!hasCustomEyewear && (
            <g>
              <circle
                cx="46"
                cy="70"
                r="9.5"
                fill="#E0F2FE"
                fillOpacity="0.32"
                stroke="#B45309"
                strokeWidth="2.8"
              />
              <circle
                cx="72"
                cy="70"
                r="9.5"
                fill="#E0F2FE"
                fillOpacity="0.32"
                stroke="#B45309"
                strokeWidth="2.8"
              />
              <path d="M55.5 70H62.5" stroke="#B45309" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          )}
        </g>
      )}

      {/* CẤP 3: Kỵ Sĩ Giữ Tiền — Khiên ngôi sao + Huy hiệu kỵ sĩ */}
      {stage === 3 && (
        <g>
          {!hasCustomHat && (
            <g>
              <path
                d="M42 46C44 31 52 24 62 24C72 24 80 31 82 46H42Z"
                fill="#E2E8F0"
                stroke="#475569"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path
                d="M62 12C68 13 72 19 67 25C62 22 57 22 56 17C56 14 59 12 62 12Z"
                fill="#F43F5E"
                stroke="#9F1239"
                strokeWidth="2.4"
              />
            </g>
          )}
          {/* Khiên ngôi sao mini bên tay trái */}
          <path
            d="M12 72H32V84C32 91 22 97 22 97C22 97 12 91 12 84V72Z"
            fill="#FDE047"
            stroke="#B45309"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M22 77L23.8 81L28 81.6L25 84.5L25.7 88.5L22 86.5L18.3 88.5L19 84.5L16 81.6L20.2 81L22 77Z"
            fill="#F59E0B"
          />
        </g>
      )}

      {/* CẤP 4: Phù Thủy Tài Chính — Mũ phù thủy lấp lánh + Đũa phép xu vàng */}
      {stage === 4 && (
        <g>
          {!hasCustomHat && (
            <g>
              <ellipse
                cx="61"
                cy="47"
                rx="38"
                ry="7.5"
                fill="#7C3AED"
                stroke="#4C1D95"
                strokeWidth="3.2"
              />
              <path
                d="M40 45L56 13C62 10 72 14 77 20C68 20 67 27 72 34L82 45H40Z"
                fill="#8B5CF6"
                stroke="#4C1D95"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path d="M43 41H79" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
              <path
                d="M58 26L59.8 29.8L63.5 31L59.8 32.5L58 36L56.2 32.5L52.5 31L56.2 29.8L58 26Z"
                fill="#FEF08A"
              />
            </g>
          )}
          {/* Đũa phép xu vàng cầm bên tay phải */}
          <path
            d="M96 92L114 64"
            stroke="#92400E"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle
            cx="115"
            cy="61"
            r="8"
            fill="#FDE047"
            stroke="#B45309"
            strokeWidth="2.8"
          />
          <text
            x="115"
            y="64.5"
            textAnchor="middle"
            fill="#92400E"
            fontSize="9.5"
            fontWeight="900"
          >
            ₫
          </text>
        </g>
      )}

      {/* CẤP 5: Đại Gia TingVí — Vương miện vàng phát sáng */}
      {stage === 5 && !hasCustomHat && (
        <g>
          <path
            d="M40 47L36 22L51 32L61 14L71 32L86 22L82 47H40Z"
            fill="#FDE047"
            stroke="#B45309"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="61" cy="37" r="4" fill="#F43F5E" />
          <circle cx="48" cy="39" r="2.8" fill="#38BDF8" />
          <circle cx="74" cy="39" r="2.8" fill="#10B981" />
        </g>
      )}

      {/* CẢM XÚC: Toát mồ hôi nhẹ khi tiêu > 85% */}
      {emotion === "sweating" && (
        <path
          d="M94 52C94 52 100 60 100 64.5C100 67.8 97.3 70.5 94 70.5C90.7 70.5 88 67.8 88 64.5C88 60 94 52 94 52Z"
          fill="#38BDF8"
          stroke="#0284C7"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}

      {/* CẢM XÚC: Hào hứng tung tăng */}
      {emotion === "excited" && (
        <g>
          <path
            d="M104 34L106.5 39.5L112 42L106.5 44.5L104 50L101.5 44.5L96 42L101.5 39.5L104 34Z"
            fill="#FACC15"
          />
          <circle cx="19" cy="30" r="4" fill="#FB7185" />
          <circle cx="110" cy="54" r="3" fill="#38BDF8" />
        </g>
      )}
    </g>
  );
}
