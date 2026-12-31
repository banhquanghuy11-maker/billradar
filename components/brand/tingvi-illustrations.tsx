import * as React from "react";
import { cn } from "cn";

export type WalletMood = "happy" | "worried" | "alert";

interface TingViHealthMascotProps {
  mood: WalletMood;
  className?: string;
}

/**
 * 3 biểu cảm linh vật TingVí trên thẻ "Sức khỏe ví tháng này":
 * - happy (<75% hạn mức): ví xanh cười tươi có ngôi sao lấp lánh
 * - worried (75-100%): ví cam hơi lo lắng với giọt mồ hôi nhỏ
 * - alert (>100% hoặc có khoản đến hạn hôm nay/quá hạn): ví đỏ cầm loa báo động dễ thương
 */
export function TingViHealthMascot({
  mood,
  className,
}: TingViHealthMascotProps) {
  if (mood === "worried") {
    return (
      <svg
        viewBox="0 0 128 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", className)}
      >
        {/* Sóng nhỏ báo chú ý */}
        <path
          d="M64 10V18M44 17L49 23M84 17L79 23"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Chuông nhỏ nghiêng nhẹ */}
        <path
          d="M52 34C52 27.5 57.4 22.5 64 22.5C70.6 22.5 76 27.5 76 34V38H52V34Z"
          fill="#FDE047"
          stroke="#D97706"
          strokeWidth="3"
        />
        <rect
          x="48"
          y="36"
          width="32"
          height="5.5"
          rx="2.75"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="2.4"
        />

        {/* Bóng mềm */}
        <ellipse cx="64" cy="109" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.1" />

        {/* Thân ví màu cam ấm */}
        <rect x="24" y="43" width="76" height="58" rx="20" fill="#C2410C" />
        <rect
          x="21"
          y="47"
          width="78"
          height="54"
          rx="19"
          fill="#FB923C"
          stroke="#C2410C"
          strokeWidth="3.6"
        />
        <path
          d="M35 52.5H85C89.5 52.5 93 55.5 93.8 59.5C89 56.8 85.5 56 81 56H38C33 56 29.5 57.5 26.2 59.5C27 55.5 30.5 52.5 35 52.5Z"
          fill="#FED7AA"
          fillOpacity="0.7"
        />

        {/* Quai cài màu vàng hổ phách */}
        <rect
          x="83"
          y="65"
          width="24"
          height="20"
          rx="10"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="3.2"
        />
        <circle cx="94" cy="75" r="4.2" fill="#FEF9C3" stroke="#B45309" strokeWidth="2" />

        {/* Giọt mồ hôi xanh bé xíu góc trán */}
        <path
          d="M84 55C84 55 89 61 89 64.2C89 66.8 86.8 68.8 84 68.8C81.2 68.8 79 66.8 79 64.2C79 61 84 55 84 55Z"
          fill="#38BDF8"
          stroke="#0284C7"
          strokeWidth="2.2"
        />

        {/* Lông mày hơi lo lắng */}
        <path
          d="M39 63L49 60M76 63L66 60"
          stroke="#431407"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Mắt */}
        <circle cx="46" cy="72" r="4.8" fill="#1E293B" />
        <circle cx="47.5" cy="70.5" r="1.6" fill="#FFFFFF" />
        <circle cx="70" cy="72" r="4.8" fill="#1E293B" />
        <circle cx="71.5" cy="70.5" r="1.6" fill="#FFFFFF" />

        {/* Miệng lượn sóng hơi lo */}
        <path
          d="M50 83C52.5 80.5 55.5 80.5 58 83C60.5 85.5 63.5 85.5 66 83"
          stroke="#1E293B"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (mood === "alert") {
    return (
      <svg
        viewBox="0 0 132 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", className)}
      >
        {/* Sóng âm báo động từ chiếc loa */}
        <path
          d="M111 45L122 39M114 55H126M111 65L121 71"
          stroke="#F43F5E"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Tia chớp chấm than trên đầu */}
        <path
          d="M55 11V24"
          stroke="#F43F5E"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="55" cy="31" r="2.8" fill="#F43F5E" />

        {/* Bóng mềm */}
        <ellipse cx="56" cy="109" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.1" />

        {/* Thân ví đỏ san hô dễ thương */}
        <rect x="18" y="43" width="74" height="58" rx="20" fill="#BE123C" />
        <rect
          x="15"
          y="47"
          width="76"
          height="54"
          rx="19"
          fill="#F43F5E"
          stroke="#BE123C"
          strokeWidth="3.6"
        />
        <path
          d="M29 52.5H77C81.5 52.5 85 55.5 85.8 59.5C81 56.8 77.5 56 73 56H32C27 56 23.5 57.5 20.2 59.5C21 55.5 24.5 52.5 29 52.5Z"
          fill="#FDA4AF"
          fillOpacity="0.6"
        />

        {/* Loa phóng thanh báo động màu vàng bên phải */}
        <path
          d="M84 58L106 44V68L84 62V58Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <rect
          x="79"
          y="55"
          width="8"
          height="10"
          rx="3"
          fill="#FB923C"
          stroke="#B45309"
          strokeWidth="2.5"
        />
        <path
          d="M86 64L89 74"
          stroke="#B45309"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Gương mặt mắt tròn xoe & miệng chữ O dễ thương */}
        <circle cx="38" cy="70" r="6.2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
        <circle cx="39.5" cy="70" r="2.8" fill="#1E293B" />

        <circle cx="62" cy="70" r="6.2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
        <circle cx="63.5" cy="70" r="2.8" fill="#1E293B" />

        {/* Miệng chữ O hô vang */}
        <ellipse
          cx="50"
          cy="84"
          rx="5.2"
          ry="6"
          fill="#881337"
          stroke="#1E293B"
          strokeWidth="2.8"
        />
      </svg>
    );
  }

  // mood === "happy" (< 75% hạn mức): ví xanh cười tươi có ngôi sao lấp lánh
  return (
    <svg
      viewBox="0 0 128 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Ngôi sao vàng lấp lánh hai bên */}
      <path
        d="M22 24L25 31L32 34L25 37L22 44L19 37L12 34L19 31L22 24Z"
        fill="#FACC15"
        stroke="#CA8A04"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M106 20L108.5 25.5L114 28L108.5 30.5L106 36L103.5 30.5L98 28L103.5 25.5L106 20Z"
        fill="#EC4899"
      />
      <circle cx="96" cy="43" r="3.5" fill="#FACC15" />

      {/* Chuông vàng "ting" tươi vui */}
      <circle cx="62" cy="18" r="4.2" fill="#F59E0B" />
      <path
        d="M49 34C49 26.8 54.8 21 62 21C69.2 21 75 26.8 75 34V38H49V34Z"
        fill="#FACC15"
        stroke="#D97706"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <rect
        x="45.5"
        y="35.5"
        width="33"
        height="6"
        rx="3"
        fill="#F59E0B"
        stroke="#B45309"
        strokeWidth="2.5"
      />

      {/* Bóng mềm */}
      <ellipse cx="62" cy="109" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.1" />

      {/* Thân ví xanh ngọc tươi */}
      <rect x="23" y="43" width="74" height="58" rx="20" fill="#047857" />
      <rect
        x="20"
        y="47"
        width="78"
        height="54"
        rx="19"
        fill="#10B981"
        stroke="#047857"
        strokeWidth="3.6"
      />
      <path
        d="M34 52.5H84C88.5 52.5 92 55.5 92.8 59.5C88 56.8 84.5 56 80 56H37C32 56 28.5 57.5 25.2 59.5C26 55.5 29.5 52.5 34 52.5Z"
        fill="#6EE7B7"
        fillOpacity="0.65"
      />

      {/* Quai cài hồng MoMo */}
      <rect
        x="82"
        y="65"
        width="24"
        height="20"
        rx="10"
        fill="#EC4899"
        stroke="#9D174D"
        strokeWidth="3.4"
      />
      <circle cx="93" cy="75" r="4.4" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2" />

      {/* Mắt cười híp rạng rỡ ^ ^ */}
      <path
        d="M40 72C41.8 67.5 47.2 67.5 49 72"
        stroke="#0F172A"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M64 72C65.8 67.5 71.2 67.5 73 72"
        stroke="#0F172A"
        strokeWidth="3.8"
        strokeLinecap="round"
      />

      {/* Má hồng */}
      <ellipse cx="36" cy="78" rx="5.2" ry="3.2" fill="#FB7185" fillOpacity="0.72" />
      <ellipse cx="77" cy="78" rx="5.2" ry="3.2" fill="#FB7185" fillOpacity="0.72" />

      {/* Miệng cười tươi */}
      <path
        d="M49 79.5C51.5 85.2 61.5 85.2 64 79.5"
        stroke="#0F172A"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Tranh minh họa Empty State (Chưa có khoản chi nào hoặc Tab Chia nhóm đang trống).
 */
export function TingViEmptyIllustration({
  variant = "all",
  className,
}: {
  variant?: "all" | "group";
  className?: string;
}) {
  if (variant === "group") {
    return (
      <svg
        viewBox="0 0 200 130"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("select-none", className)}
      >
        {/* Đường kết nối chia bill */}
        <path
          d="M52 72C72 48 128 48 148 72"
          stroke="#F472B6"
          strokeWidth="4"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <circle cx="100" cy="40" r="14" fill="#FEF08A" stroke="#CA8A04" strokeWidth="3" />
        <text
          x="100"
          y="45"
          textAnchor="middle"
          fill="#854D0E"
          fontSize="14"
          fontWeight="900"
        >
          ₫
        </text>

        {/* Bạn ví hồng bên trái */}
        <rect x="20" y="66" width="48" height="38" rx="14" fill="#EC4899" stroke="#9D174D" strokeWidth="3.2" />
        <circle cx="36" cy="83" r="3.2" fill="#0F172A" />
        <circle cx="52" cy="83" r="3.2" fill="#0F172A" />
        <path d="M40 90C42 93 46 93 48 90" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />

        {/* Ví TingVí xanh ở giữa */}
        <rect x="70" y="58" width="60" height="48" rx="16" fill="#10B981" stroke="#047857" strokeWidth="3.6" />
        <circle cx="89" cy="80" r="4" fill="#0F172A" />
        <circle cx="111" cy="80" r="4" fill="#0F172A" />
        <path d="M94 88C97 92.5 103 92.5 106 88" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />

        {/* Bạn ví xanh dương bên phải */}
        <rect x="132" y="66" width="48" height="38" rx="14" fill="#38BDF8" stroke="#0369A1" strokeWidth="3.2" />
        <circle cx="148" cy="83" r="3.2" fill="#0F172A" />
        <circle cx="164" cy="83" r="3.2" fill="#0F172A" />
        <path d="M152 90C154 93 158 93 160 90" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />

        {/* Bóng mềm */}
        <ellipse cx="100" cy="116" rx="74" ry="6" fill="#0F172A" fillOpacity="0.08" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Đồng xu vàng rơi vào ví */}
      <circle cx="90" cy="24" r="14" fill="#FACC15" stroke="#CA8A04" strokeWidth="3.2" />
      <text
        x="90"
        y="29"
        textAnchor="middle"
        fill="#854D0E"
        fontSize="14"
        fontWeight="900"
      >
        ₫
      </text>
      {/* Ngôi sao vui nhộn */}
      <path
        d="M38 38L41 44L47 47L41 50L38 56L35 50L29 47L35 44L38 38Z"
        fill="#EC4899"
      />
      <path
        d="M144 34L146.5 39.5L152 42L146.5 44.5L144 50L141.5 44.5L136 42L141.5 39.5L144 34Z"
        fill="#38BDF8"
      />

      {/* Thân ví xanh tươi */}
      <rect x="50" y="50" width="80" height="58" rx="20" fill="#047857" />
      <rect x="47" y="54" width="82" height="54" rx="19" fill="#10B981" stroke="#047857" strokeWidth="3.6" />
      <rect x="114" y="71" width="22" height="18" rx="9" fill="#EC4899" stroke="#9D174D" strokeWidth="3.2" />
      <circle cx="124" cy="80" r="3.8" fill="#FEF08A" />

      {/* Gương mặt thân thiện */}
      <circle cx="72" cy="77" r="4.6" fill="#0F172A" />
      <circle cx="73.5" cy="75.5" r="1.5" fill="#FFFFFF" />
      <circle cx="98" cy="77" r="4.6" fill="#0F172A" />
      <circle cx="99.5" cy="75.5" r="1.5" fill="#FFFFFF" />
      <ellipse cx="64" cy="84" rx="4.5" ry="2.8" fill="#FB7185" fillOpacity="0.7" />
      <ellipse cx="106" cy="84" rx="4.5" ry="2.8" fill="#FB7185" fillOpacity="0.7" />
      <path d="M78 85.5C81 90 89 90 92 85.5" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" />

      <ellipse cx="90" cy="118" rx="46" ry="5.5" fill="#0F172A" fillOpacity="0.08" />
    </svg>
  );
}

/**
 * Tranh minh họa trạng thái "Thảnh thơi" khi không có hóa đơn nào khẩn cấp trong 7 ngày tới.
 */
export function TingViRelaxIllustration({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Pháo giấy & ngôi sao chúc mừng */}
      <circle cx="34" cy="30" r="4" fill="#FACC15" />
      <circle cx="148" cy="28" r="4.5" fill="#EC4899" />
      <rect x="46" y="16" width="8" height="8" rx="2" transform="rotate(20 46 16)" fill="#38BDF8" />
      <rect x="130" y="18" width="8" height="8" rx="2" transform="rotate(-18 130 18)" fill="#10B981" />
      <path
        d="M90 10L93 17L100 20L93 23L90 30L87 23L80 20L87 17L90 10Z"
        fill="#FACC15"
      />

      {/* Thân ví xanh tươi thư giãn */}
      <rect x="52" y="42" width="76" height="54" rx="19" fill="#047857" />
      <rect x="49" y="46" width="78" height="52" rx="18" fill="#10B981" stroke="#047857" strokeWidth="3.6" />
      <rect x="113" y="63" width="21" height="17" rx="8.5" fill="#EC4899" stroke="#9D174D" strokeWidth="3" />

      {/* Kính râm siêu ngầu */}
      <rect x="61" y="61" width="22" height="14" rx="6" fill="#0F172A" />
      <rect x="91" y="61" width="22" height="14" rx="6" fill="#0F172A" />
      <path d="M83 66H91" stroke="#0F172A" strokeWidth="3.2" />
      <path d="M66 65L71 65" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.6" />
      <path d="M96 65L101 65" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.6" />

      {/* Nụ cười tự tin thảnh thơi */}
      <path d="M77 82C81 87 93 87 97 82" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" />

      {/* Bóng mềm */}
      <ellipse cx="90" cy="109" rx="44" ry="5.5" fill="#0F172A" fillOpacity="0.08" />
    </svg>
  );
}

/**
 * Linh vật TingVí biểu cảm ngơ ngác dễ thương cho trang 404 (Không tìm thấy trang).
 */
export function TingViNotFoundMascot({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Dấu chấm hỏi lơ lửng dễ thương */}
      <circle cx="122" cy="28" r="15" fill="#FEF08A" stroke="#CA8A04" strokeWidth="3.2" />
      <text
        x="122"
        y="34"
        textAnchor="middle"
        fill="#854D0E"
        fontSize="18"
        fontWeight="900"
      >
        ?
      </text>
      <circle cx="34" cy="36" r="10" fill="#FCE7F3" stroke="#DB2777" strokeWidth="2.6" />
      <text
        x="34"
        y="40.5"
        textAnchor="middle"
        fill="#BE185D"
        fontSize="12"
        fontWeight="900"
      >
        ?
      </text>

      {/* Chuông nhỏ nghiêng sang một bên */}
      <g transform="rotate(-12 74 44)">
        <circle cx="74" cy="20" r="4" fill="#F59E0B" />
        <path
          d="M61 36C61 28.8 66.8 23 74 23C81.2 23 87 28.8 87 36V40H61V36Z"
          fill="#FACC15"
          stroke="#D97706"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <rect
          x="57.5"
          y="37.5"
          width="33"
          height="6"
          rx="3"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="2.4"
        />
      </g>

      {/* Bóng mềm */}
      <ellipse cx="78" cy="126" rx="44" ry="6" fill="#0F172A" fillOpacity="0.1" />

      {/* Thân ví xanh ngọc */}
      <rect x="34" y="52" width="84" height="64" rx="22" fill="#047857" />
      <rect
        x="31"
        y="56"
        width="88"
        height="60"
        rx="21"
        fill="#10B981"
        stroke="#047857"
        strokeWidth="3.8"
      />
      <path
        d="M46 62H102C107 62 110.5 65 111.5 69.5C106.5 66.5 102.5 65.5 97.5 65.5H49C43.5 65.5 40 67 36.5 69.5C37.5 65 41 62 46 62Z"
        fill="#6EE7B7"
        fillOpacity="0.6"
      />

      {/* Quai cài hồng */}
      <rect
        x="101"
        y="76"
        width="26"
        height="22"
        rx="11"
        fill="#EC4899"
        stroke="#9D174D"
        strokeWidth="3.4"
      />
      <circle cx="113" cy="87" r="4.5" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2" />

      {/* Đôi mắt to nhỏ ngơ ngác */}
      <circle cx="57" cy="83" r="7.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.8" />
      <circle cx="59" cy="82" r="3.4" fill="#0F172A" />
      <circle cx="85" cy="83" r="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.8" />
      <circle cx="86.5" cy="83.5" r="2.6" fill="#0F172A" />

      {/* Lông mày nhướng ngạc nhiên */}
      <path d="M49 71C53 68 59 68 63 71" stroke="#064E3B" strokeWidth="3" strokeLinecap="round" />
      <path d="M80 73L90 74" stroke="#064E3B" strokeWidth="3" strokeLinecap="round" />

      {/* Miệng chữ o nhỏ xíu */}
      <circle cx="71" cy="99" r="4.2" fill="#064E3B" stroke="#0F172A" strokeWidth="2.4" />
    </svg>
  );
}

/**
 * Linh vật TingVí biểu cảm bối rối cho trang Error (sự cố ngoài ý muốn).
 */
export function TingViErrorMascot({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Tia bối rối xung quanh */}
      <path
        d="M36 34L44 40M28 48L38 50M124 34L116 40M132 48L122 50"
        stroke="#F97316"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Giọt mồ hôi rơi */}
      <path
        d="M116 58C116 58 122 65.5 122 69.5C122 72.8 119.3 75.5 116 75.5C112.7 75.5 110 72.8 110 69.5C110 65.5 116 58 116 58Z"
        fill="#38BDF8"
        stroke="#0284C7"
        strokeWidth="2.6"
      />

      {/* Bóng mềm */}
      <ellipse cx="78" cy="126" rx="44" ry="6" fill="#0F172A" fillOpacity="0.1" />

      {/* Thân ví cam san hô dịu */}
      <rect x="34" y="50" width="84" height="66" rx="22" fill="#C2410C" />
      <rect
        x="31"
        y="54"
        width="88"
        height="62"
        rx="21"
        fill="#FB923C"
        stroke="#C2410C"
        strokeWidth="3.8"
      />

      {/* Miếng băng cá nhân nhỏ đáng yêu trên trán */}
      <g transform="rotate(-14 60 64)">
        <rect
          x="45"
          y="58"
          width="30"
          height="12"
          rx="6"
          fill="#FEF3C7"
          stroke="#D97706"
          strokeWidth="2.2"
        />
        <circle cx="56" cy="64" r="1.2" fill="#D97706" />
        <circle cx="64" cy="64" r="1.2" fill="#D97706" />
      </g>

      {/* Quai cài vàng */}
      <rect
        x="101"
        y="76"
        width="26"
        height="22"
        rx="11"
        fill="#FACC15"
        stroke="#B45309"
        strokeWidth="3.4"
      />
      <circle cx="113" cy="87" r="4.5" fill="#FFFBEB" stroke="#B45309" strokeWidth="2" />

      {/* Mắt nhắm chặt > < bối rối */}
      <path
        d="M50 81L60 86L50 91"
        stroke="#1E293B"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M92 81L82 86L92 91"
        stroke="#1E293B"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Miệng lượn sóng bối rối */}
      <path
        d="M60 100C63 97 66.5 97 69.5 100C72.5 103 76 103 79 100C81 98 83 98 85 100"
        stroke="#1E293B"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
