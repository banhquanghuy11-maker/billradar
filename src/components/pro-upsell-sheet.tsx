"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Crown } from "lucide-react";
import type { ProEntitlementFeature } from "@/src/lib/pro-entitlements";
import { getLowestProPriceShortLabel } from "@/src/lib/pro-plans";
import type { ProFeatureKey } from "@/src/lib/subscription";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type UnifiedProUpsellFeature =
  | ProEntitlementFeature
  | ProFeatureKey;

const UPSELL_COPY: Record<
  UnifiedProUpsellFeature,
  { title: string; subtitle: string }
> = {
  wallets: {
    title: "Đủ 3 ví miễn phí rồi nè!",
    subtitle: "Lên TingVí Pro để tạo không giới hạn ví tiền cho từng mục đích.",
  },
  piggy: {
    title: "Ống heo đầy 3 hũ rồi!",
    subtitle: "Lên TingVí Pro để mở thêm thật nhiều ống heo mục tiêu cùng lúc.",
  },
  budgets: {
    title: "Đủ 3 hũ giới hạn rồi nè!",
    subtitle:
      "Lên TingVí Pro để đặt mức trần chi tiêu không giới hạn cho mọi danh mục.",
  },
  excel_export: {
    title: "Xuất bảng chi tiêu Excel chỉ 1 chạm",
    subtitle:
      "Tải ngay bảng chi tiêu tháng đẹp chuẩn tiếng Việt mở mượt trên Excel.",
  },
  royal_outfit: {
    title: "Mặc thử đẹp quá trời luôn!",
    subtitle:
      "Bộ Vương miện vàng, Cánh thiên thần & Kính ngôi sao được mở khóa sẵn cho TingVí Pro.",
  },
  vip_story: {
    title: "Khung ảnh VIP quá xịn luôn!",
    subtitle:
      "Lưu và chia sẻ thẻ tổng kết Vàng Hoàng Gia & Đêm Sao Pastel với TingVí Pro.",
  },
  calendar_sync: {
    title: "Đồng bộ Lịch điện thoại 1 chạm",
    subtitle:
      "Đưa toàn bộ lịch hóa đơn vào Lịch iPhone & Google Calendar để điện thoại tự nhắc đúng giờ.",
  },
  unlimited_groups: {
    title: "Tạo nhóm chung không giới hạn",
    subtitle:
      "Chia tiền phòng trọ, điện nước và các gói đăng ký cùng nhiều nhóm bạn mà không lo giới hạn.",
  },
  recap_csv: {
    title: "Tổng kết tháng & Xuất bảng Excel",
    subtitle:
      "Xem thống kê chi tiết cuối tháng và tải ngay bảng Excel đầy đủ không lỗi dấu tiếng Việt.",
  },
  sinking_quick_add: {
    title: "Tiết kiệm dài kỳ thông minh",
    subtitle:
      "Để dành dần mỗi tháng cho các khoản đóng theo quý / năm để tới hạn không bị hụt ví.",
  },
  pro_badge: {
    title: "Sở hữu Huy hiệu TingVí Pro 👑",
    subtitle:
      "Mở khóa toàn bộ đặc quyền VIP, nhân đôi Xu nuôi Bé Ví và tạo không giới hạn mọi danh mục.",
  },
};

const DEFAULT_UPSELL_COPY = {
  title: "Mở khóa toàn bộ TingVí Pro!",
  subtitle:
    "Trải nghiệm không giới hạn Ví, Ống heo, Đồng bộ Lịch & nhân đôi Xu nuôi Bé Ví mỗi ngày.",
};

const TOP_PRO_PERKS = [
  "Không giới hạn Ví tiền, Ống heo, Hũ chi tiêu & Nhóm chung",
  "Đồng bộ Lịch điện thoại 1 chạm & Xuất bảng Excel chuẩn tiếng Việt",
  "Nhân đôi Xu nuôi Bé Ví + Tặng 2 khiên/tháng + Bộ Hoàng gia VIP",
];

interface ProUpsellSheetProps {
  open: boolean;
  feature: UnifiedProUpsellFeature | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * Hộp thoại mời nâng cấp TingVí Pro duy nhất toàn app (phong cách Chibi Cute VIP).
 * Giá tự động đọc từ `src/lib/pro-plans.ts` ("Chỉ từ 2k").
 */
export function ProUpsellSheet({
  open,
  feature,
  onOpenChange,
}: ProUpsellSheetProps) {
  const copy = (feature && UPSELL_COPY[feature]) || DEFAULT_UPSELL_COPY;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <div className="space-y-4 px-5 pt-4 pb-[calc(1.35rem+env(safe-area-inset-bottom,0px))] text-center md:p-6">
          {/* Linh vật Bé Ví đội Vương miện vàng + Cánh thiên thần */}
          <div className="mx-auto flex size-26 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-br from-[#FEF3C7] via-[#FFFBF5] to-[#E8FBF3] shadow-inner dark:border-amber-700 dark:from-amber-950/55 dark:to-emerald-950/35">
            <TingViMascot
              variant="happy"
              equipped={{ hat: "hat_crown", accessory: "acc_wings" }}
              animated
              className="size-24"
            />
          </div>

          <DialogHeader className="items-center text-center space-y-1">
            <DialogTitle className="text-xl font-black tracking-tight text-foreground">
              {copy.title}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm font-bold text-muted-foreground leading-relaxed max-w-xs">
              {copy.subtitle}
            </DialogDescription>
          </DialogHeader>

          {/* 3 gạch đầu dòng quyền lợi Pro nổi bật nhất */}
          <ul className="space-y-2 rounded-3xl border-2 border-amber-200/80 bg-[#FEF3C7]/45 p-3.5 text-left dark:border-amber-900/60 dark:bg-amber-950/25">
            {TOP_PRO_PERKS.map((perk) => (
              <li
                key={perk}
                className="flex items-start gap-2 text-xs font-extrabold text-foreground leading-snug"
              >
                <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Check className="size-3 stroke-[3]" />
                </span>
                <span>{perk}</span>
              </li>
            ))}
          </ul>

          {/* Nút nổi 3D lớn dẫn thẳng sang /pro + Nút Để sau nha */}
          <div className="space-y-2 pt-1">
            <Link
              href="/pro"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-500 border-b-4 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 px-4 text-sm sm:text-base font-black text-slate-950 shadow-sm transition-all hover:brightness-105 active:border-b-0 active:translate-y-[3px]"
            >
              <Crown className="size-5" />
              <span>
                Xem gói TingVí Pro · Chỉ từ {getLowestProPriceShortLabel()}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex min-h-9 items-center justify-center rounded-full px-4 py-1 text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Để sau nha
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
