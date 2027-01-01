import { isLifetimeProExpiry } from "@/src/lib/pro-plans";

export type ProTourKey =
  | "full_pro"
  | "excel_export"
  | "streak_shield"
  | "payout_tracking";

export type RewardShopTourAction = "open_wheel" | "open_direct" | "close";

export interface ProTourStep {
  id: string;
  route: string;
  /** Giữ nguyên trang hiện tại (ví dụ các bước nằm bên trong Dialog Cửa hàng Điểm Ting) */
  stayOnCurrentRoute?: boolean;
  /** Điều khiển tự động mở/chuyển tab hoặc đóng Cửa hàng Điểm Ting */
  rewardShopAction?: RewardShopTourAction;
  targetTourId: string;
  title: string;
  badge: string;
  stepsAZ: string[];
  tip: string;
}

export interface ProTourDefinition {
  key: ProTourKey;
  name: string;
  mascotCrown: boolean;
  steps: ProTourStep[];
}

export const PRO_TOUR_DEFINITIONS: Record<ProTourKey, ProTourDefinition> = {
  full_pro: {
    key: "full_pro",
    name: "Khám phá TingVí Pro A–Z",
    mascotCrown: true,
    steps: [
      {
        id: "pro_wallets_installments",
        route: "/wallets?tab=wallets",
        rewardShopAction: "close",
        targetTourId: "pro-wallets-add",
        title: "Không giới hạn Ví, Trả góp & Sổ nợ",
        badge: "Ví & nghĩa vụ",
        stepsAZ: [
          "Chạm “+ Thêm ví” → tách riêng Tiền mặt, Ngân hàng, Quỹ dự phòng không giới hạn.",
          "Mở tab “Trả góp” hoặc “Vay & Nợ” để theo dõi các khoản cần thanh toán.",
          "Kéo xuống “Giới hạn chi tiêu” → đặt mức trần cho mọi danh mục để khỏi lố tay.",
        ],
        tip: "Tách rõ từng ví giúp Bé Ví tính chuẩn con số Hôm nay được tiêu hơn hẳn đó!",
      },
      {
        id: "pro_stats_excel",
        route: "/wallets?tab=stats",
        rewardShopAction: "close",
        targetTourId: "pro-stats-export",
        title: "Thống kê 6 tháng & Xuất báo cáo Excel",
        badge: "Thống kê VIP",
        stepsAZ: [
          "Dùng mũi tên < > chọn tháng → kéo xuống xem biểu đồ tròn & xu hướng 6 tháng.",
          "Chạm “Xuất Excel” → tải ngay file chi tiêu chi tiết (mở chuẩn dấu tiếng Việt).",
          "Chạm “Ảnh khoe” hoặc “Bản tin tuần” → tạo ảnh tổng kết khung VIP chia sẻ ngay.",
        ],
        tip: "Cuối tháng xuất 1 file là nhìn ra liền khoản nào đang ngốn ví nhất!",
      },
      {
        id: "pro_calendar_sync",
        route: "/calendar",
        rewardShopAction: "close",
        targetTourId: "pro-calendar-sync",
        title: "Đồng bộ Lịch điện thoại 1 chạm",
        badge: "Nhắc hạn tự động",
        stepsAZ: [
          "Chạm thẻ “Đồng bộ Lịch điện thoại” ngay trên đầu trang Lịch.",
          "Chọn “iPhone” hoặc “Google Calendar” → xác nhận đăng ký chỉ 1 lần duy nhất.",
          "Mọi hóa đơn định kỳ sẽ tự hiện và reo chuông nhắc ngay trên điện thoại của bạn.",
        ],
        tip: "Nối lịch xong là quên mở TingVí cũng không sợ trễ tiền phòng hay quên hủy gói!",
      },
      {
        id: "pro_unlimited_groups",
        route: "/groups",
        rewardShopAction: "close",
        targetTourId: "pro-groups-create",
        title: "Tạo không giới hạn Nhóm chung",
        badge: "Nhóm & Quỹ chung",
        stepsAZ: [
          "Chạm “+ Tạo nhóm” → lập bao nhiêu nhóm Phòng trọ, Gia đình hay Đi chơi tùy thích.",
          "Chọn chế độ Chia tiền (tự cấn trừ nợ chéo + mã QR) hoặc Quỹ chung minh bạch.",
          "Gửi mã mời 6 ký tự cho bạn bè vào nhóm chỉ trong 3 giây.",
        ],
        tip: "Tách riêng từng nhóm đi ăn, ở ghép, du lịch cho tiền bạc luôn rạch ròi 100%!",
      },
      {
        id: "pro_streak_mascot",
        route: "/profile",
        rewardShopAction: "close",
        targetTourId: "pro-profile-streak",
        title: "x2 Điểm Ting, Khiên giữ chuỗi & Tủ đồ Chibi VIP",
        badge: "Đặc quyền VIP",
        stepsAZ: [
          "Thành viên Pro tự động nhận x2 Điểm Ting mỗi ngày và +2 Khiên đầu mỗi tháng.",
          "Khiên tự động bật lên bảo vệ chuỗi lửa nếu bạn lỡ quên ghi chi tiêu 1 ngày.",
          "Mở tab “Bé Ví” trong Đổi thưởng để thử Vương miện và trang phục VIP.",
        ],
        tip: "Thử Tủ đồ Chibi VIP và giữ chuỗi ghi chép đều tay mỗi ngày!",
      },
    ],
  },

  excel_export: {
    key: "excel_export",
    name: "Hướng dẫn Xuất báo cáo Excel",
    mascotCrown: false,
    steps: [
      {
        id: "single_excel_export",
        route: "/wallets?tab=stats",
        rewardShopAction: "close",
        targetTourId: "pro-stats-export",
        title: "Xuất bảng chi tiêu Excel trong 1 chạm",
        badge: "Lượt Xuất Excel",
        stepsAZ: [
          "Chọn đúng tháng bạn muốn tổng hợp bằng nút < > ở góc trái.",
          "Chạm nút “Xuất Excel” đang sáng → hệ thống tự trừ 1 lượt miễn phí của bạn.",
          "Mở file vừa tải bằng Excel hoặc Google Trang tính để xem trọn chi tiết thu chi.",
        ],
        tip: "File đã chuẩn tiếng Việt sẵn sàng, mở trên điện thoại hay máy tính đều đẹp!",
      },
    ],
  },

  streak_shield: {
    key: "streak_shield",
    name: "Cách hoạt động của Khiên giữ chuỗi",
    mascotCrown: false,
    steps: [
      {
        id: "single_streak_shield",
        route: "/profile",
        rewardShopAction: "close",
        targetTourId: "pro-profile-streak",
        title: "Khiên bảo vệ chuỗi lửa Streak",
        badge: "Khiên giữ chuỗi",
        stepsAZ: [
          "Số lượng 🛡️ Khiên hiện ngay cạnh chuỗi lửa ghi chi tiêu của bạn.",
          "Nếu bận quá lỡ quên ghi 1 ngày → Khiên tự kích hoạt giữ nguyên chuỗi không bị về 0.",
          "Ghi chi tiêu đều mỗi ngày để tích thêm Điểm Ting quay quà thật hoặc đổi thêm Khiên.",
        ],
        tip: "Có Khiên bảo kê rồi, yên tâm giữ chuỗi thật dài cùng Bé Ví nha!",
      },
    ],
  },

  payout_tracking: {
    key: "payout_tracking",
    name: "Theo dõi đơn nhận quà thật",
    mascotCrown: false,
    steps: [
      {
        id: "payout_tracking_card",
        route: "/",
        stayOnCurrentRoute: true,
        rewardShopAction: "open_wheel",
        targetTourId: "reward-payout-history",
        title: "Đơn của bạn đang chờ phê duyệt 🟡",
        badge: "Tiến độ đơn",
        stepsAZ: [
          "Yêu cầu nhận thưởng vừa tạo đã hiển thị ngay tại đây với nhãn “Đang chờ phê duyệt”.",
          "Admin đã nhận đủ thông tin STK / SĐT và sẽ kiểm tra chuyển khoản hoặc nạp thẻ sớm.",
          "Khi duyệt xong, xác nhận bank hoặc mã thẻ cào sẽ hiện kèm nút Copy ngay trên thẻ này.",
        ],
        tip: "Bạn có thể mở lại Vòng quay để kiểm tra trạng thái đơn bất cứ lúc nào nhé!",
      },
      {
        id: "payout_tracking_bell",
        route: "/",
        stayOnCurrentRoute: false,
        rewardShopAction: "close",
        targetTourId: "top-notifications-bell",
        title: "Theo dõi Chuông thông báo khi quà về",
        badge: "Thông báo",
        stepsAZ: [
          "Chạm biểu tượng Chuông ở đầu trang để xem các thông báo mới nhất từ TingVí.",
          "Ngay khi Admin bấm Hoàn tất trao thưởng, chuông sẽ báo ngay kèm thông báo đẩy.",
          "Bấm vào thông báo là mở thẳng thẻ nhận mã thẻ cào hoặc xác nhận chuyển khoản.",
        ],
        tip: "Bật thông báo trong Cài đặt để tiền vừa ting là biết liền nha!",
      },
    ],
  },
};

export const PRO_TOUR_KEYS: ProTourKey[] = [
  "full_pro",
  "excel_export",
  "streak_shield",
  "payout_tracking",
];

export const PRO_WELCOME_HIGHLIGHTS: Array<{
  emoji: string;
  title: string;
  desc: string;
}> = [
  {
    emoji: "👛",
    title: "Không giới hạn Ví",
    desc: "Bản thường tối đa 3 Ví; theo dõi khoản góp và vay nợ cùng chỗ",
  },
  {
    emoji: "📊",
    title: "Xuất báo cáo & Khung Story VIP",
    desc: "Tải bảng chi tiêu dạng CSV, mở trực tiếp bằng Excel",
  },
  {
    emoji: "📅",
    title: "Đồng bộ Lịch điện thoại",
    desc: "Nhận nhắc hạn tự động trên lịch của bạn",
  },
  {
    emoji: "👑",
    title: "x2 Điểm Ting, +2 Khiên/tháng & Tủ đồ Chibi VIP",
    desc: "Mở sẵn trang phục, mũ và phụ kiện đặc biệt",
  },
];

export function getProTourDefinition(key: ProTourKey): ProTourDefinition {
  return PRO_TOUR_DEFINITIONS[key];
}

export function buildProWelcomeStorageKey(
  userId: string,
  proExpiresAt: string | null | undefined,
  now: Date = new Date()
): string {
  const cleanId = userId.trim();
  if (!cleanId) return "";
  const expiryToken = isLifetimeProExpiry(proExpiresAt, now)
    ? "lifetime"
    : proExpiresAt?.trim() || "active";
  return `tingvi_pro_welcome_seen_${cleanId}_${expiryToken}`;
}

export interface ShouldShowProWelcomeParams {
  userId: string;
  isPro: boolean;
  isAdmin?: boolean;
  proExpiresAt?: string | null;
  seenKeys: ReadonlySet<string> | readonly string[];
  isOnboardingOpen?: boolean;
  isTourActive?: boolean;
  pathname?: string | null;
  now?: Date;
}

/**
 * Xác định có nên tự động hiện Hộp chào mừng TingVí Pro hay không.
 * Đảm bảo chỉ hiện đúng 1 lần cho mỗi đợt lên Pro / gia hạn mới của từng người dùng.
 */
export function shouldShowProWelcomeModal(
  params: ShouldShowProWelcomeParams
): { show: boolean; storageKey: string } {
  const storageKey = buildProWelcomeStorageKey(
    params.userId,
    params.proExpiresAt,
    params.now
  );

  if (!storageKey || !params.isPro) {
    return { show: false, storageKey };
  }

  // Tài khoản Admin mặc định có quyền Pro mà không qua đơn hàng (proExpiresAt = null) -> không tự bật modal phiền
  if (params.isAdmin && !params.proExpiresAt) {
    return { show: false, storageKey };
  }

  if (params.isOnboardingOpen || params.isTourActive) {
    return { show: false, storageKey };
  }

  if (params.pathname?.startsWith("/admin")) {
    return { show: false, storageKey };
  }

  const alreadySeen = Array.isArray(params.seenKeys)
    ? params.seenKeys.includes(storageKey)
    : (params.seenKeys as ReadonlySet<string>).has(storageKey);

  return { show: !alreadySeen, storageKey };
}
