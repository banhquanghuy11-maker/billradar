import { isLifetimeProExpiry } from "@/src/lib/pro-plans";

export type ProTourKey =
  | "full_pro"
  | "excel_export"
  | "streak_shield"
  | "rewards_wheel_guide"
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

export const WHEEL_TOUR_MIN_POINTS = 50;

export const PRO_TOUR_DEFINITIONS: Record<ProTourKey, ProTourDefinition> = {
  full_pro: {
    key: "full_pro",
    name: "Khám phá TingVí Pro A–Z",
    mascotCrown: true,
    steps: [
      {
        id: "pro_wallets_piggy",
        route: "/wallets?tab=wallets",
        rewardShopAction: "close",
        targetTourId: "pro-wallets-add",
        title: "Không giới hạn Ví, Ống heo & Hũ chi tiêu",
        badge: "Ví & Tiết kiệm",
        stepsAZ: [
          "Chạm “+ Thêm ví” → tách riêng Tiền mặt, Ngân hàng, Quỹ dự phòng không giới hạn.",
          "Chuyển tab “Ống heo” → tạo nhiều mục tiêu tiết kiệm song song, đút xu leng keng.",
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
        title: "x2 Điểm Ting, Khiên Streak & Bé Ví Hoàng gia",
        badge: "Đặc quyền VIP",
        stepsAZ: [
          "Thành viên Pro tự động nhận x2 Điểm Ting mỗi ngày và +2 Khiên đầu mỗi tháng.",
          "Khiên tự động bật lên bảo vệ chuỗi lửa nếu bạn lỡ quên ghi chi tiêu 1 ngày.",
          "Chạm “Đổi quà Pro” → tab “Bé Ví” để mặc Vương miện & Cánh Hoàng gia mở sẵn.",
        ],
        tip: "Bé Ví đội Vương miện rồi, cùng nhau giữ chuỗi lửa rực rỡ mỗi ngày nhé!",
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

  rewards_wheel_guide: {
    key: "rewards_wheel_guide",
    name: "Hướng dẫn Đổi thưởng & Vòng quay A–Z",
    mascotCrown: false,
    steps: [
      {
        id: "rewards_points_balance",
        route: "/",
        stayOnCurrentRoute: true,
        rewardShopAction: "open_wheel",
        targetTourId: "reward-points-balance",
        title: "Kho Điểm Ting & Cách kiếm miễn phí",
        badge: "Điểm Ting",
        stepsAZ: [
          "Ghi chi tiêu hằng ngày (+10 điểm), điểm danh & giữ chuỗi Streak để tích điểm không cần nạp tiền.",
          "Mời bạn bè đăng ký nhận ngay +30 điểm và nhận thưởng thêm khi chia sẻ ứng dụng.",
          "Số Điểm Ting hiện tại luôn hiển thị ngay góc trên để bạn đổi quà bất cứ lúc nào.",
        ],
        tip: "Ghi chi tiêu đều tay mỗi ngày là Điểm Ting tự đầy kho, chẳng tốn đồng nào!",
      },
      {
        id: "rewards_wheel_spin",
        route: "/",
        stayOnCurrentRoute: true,
        rewardShopAction: "open_wheel",
        targetTourId: "reward-tab-wheel",
        title: "Vòng quay may mắn — 100% có quà",
        badge: "Vòng quay",
        stepsAZ: [
          "Chạm “Quay ngay (50 điểm)” — mỗi ngày tối đa 2 lượt quay, tặng thêm +15 XP cho Bé Ví.",
          "100% trúng quà: Cà phê 20k, Thẻ cào 10k, TingVí Pro 1–3 ngày, Khiên Streak hoặc hoàn điểm.",
          "Ghi chi tiêu đều để mở khóa đầy đủ các ô quà tiền thật trên vòng quay mỗi tháng.",
        ],
        tip: "Chỉ 50 điểm một lượt, biết đâu quay phát dính ngay ly Cà phê 20k hoặc gói Pro!",
      },
      {
        id: "rewards_direct_redeem",
        route: "/",
        stayOnCurrentRoute: true,
        rewardShopAction: "open_direct",
        targetTourId: "reward-tab-direct",
        title: "Đổi thưởng thẳng chắc chắn 100%",
        badge: "Đổi thẳng",
        stepsAZ: [
          "Thích chắc chắn không cần hên xui? Cứ gom đủ điểm rồi vào tab “Đổi thẳng”.",
          "Đổi trực tiếp TingVí Pro 3/7 ngày, lượt Xuất Excel hoặc Khiên bảo vệ chuỗi Streak.",
          "Chạm nút số điểm bên phải từng gói để kích hoạt quyền lợi ngay lập tức.",
        ],
        tip: "Đủ 150 điểm là đổi liền Thẻ Pro 3 ngày trải nghiệm trọn bộ tính năng VIP!",
      },
      {
        id: "rewards_payout_history",
        route: "/",
        stayOnCurrentRoute: true,
        rewardShopAction: "open_wheel",
        targetTourId: "reward-payout-history",
        title: "Theo dõi & Nhận quà thật minh bạch",
        badge: "Quà thật",
        stepsAZ: [
          "Trúng Cà phê 20k / Thẻ cào 10k → điền STK ngân hàng hoặc SĐT để gửi yêu cầu.",
          "Đơn hiện trạng thái “Đang chờ phê duyệt” ngay tại khu vực này để bạn dễ theo dõi.",
          "Admin chuyển khoản / nạp thẻ xong sẽ nổ chuông báo ngay tại app kèm xác nhận hoặc mã thẻ.",
        ],
        tip: "Mọi đơn nhận quà đều hiển thị rõ ràng từ lúc gửi tới lúc tiền về tay!",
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
  "rewards_wheel_guide",
  "payout_tracking",
];

export const PRO_WELCOME_HIGHLIGHTS: Array<{
  emoji: string;
  title: string;
  desc: string;
}> = [
  {
    emoji: "👛",
    title: "Không giới hạn Ví, Ống heo & Hũ chi tiêu",
    desc: "Tách bạch mọi khoản tiền và đặt trần chi thoải mái",
  },
  {
    emoji: "📊",
    title: "Xuất báo cáo Excel & Khung Story VIP",
    desc: "Tải bảng chi tiêu chuẩn tiếng Việt chỉ 1 chạm",
  },
  {
    emoji: "📅",
    title: "Đồng bộ Lịch điện thoại & Tạo nhiều Nhóm",
    desc: "Tự nhắc trên iPhone/Android, lập nhóm không giới hạn",
  },
  {
    emoji: "👑",
    title: "x2 Điểm Ting, +2 Khiên/tháng & Đồ Hoàng gia",
    desc: "Tích điểm nhanh gấp đôi, mở sẵn Vương miện cho Bé Ví",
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

export function buildWheelTourSeenKey(userId: string): string {
  const cleanId = userId.trim();
  return cleanId ? `tingvi_wheel_tour_seen_${cleanId}` : "";
}

export function shouldShowWheelTourPrompt(params: {
  userId: string;
  tingCoins: number;
  seenKeys: ReadonlySet<string> | readonly string[];
}): { show: boolean; storageKey: string } {
  const storageKey = buildWheelTourSeenKey(params.userId);
  if (!storageKey || params.tingCoins < WHEEL_TOUR_MIN_POINTS) {
    return { show: false, storageKey };
  }
  const alreadySeen = Array.isArray(params.seenKeys)
    ? params.seenKeys.includes(storageKey)
    : (params.seenKeys as ReadonlySet<string>).has(storageKey);

  return { show: !alreadySeen, storageKey };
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
