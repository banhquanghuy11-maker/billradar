"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Crown, Sparkles } from "lucide-react";
import { cn } from "cn";
import {
  getProRemainingDays,
  isLifetimeProExpiry,
} from "@/src/lib/pro-plans";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Button } from "@/components/ui/button";

interface ProMemberCardProps {
  displayName?: string | null;
  proExpiresAt: string | null;
  isAdmin?: boolean;
  compact?: boolean;
  onRenewClick?: () => void;
  className?: string;
}

/**
 * Thẻ thành viên TingVí Pro VIP — nền ánh vàng pastel sang trọng kèm hiệu ứng ánh sáng lướt mượt GPU.
 */
export function ProMemberCard({
  displayName,
  proExpiresAt,
  isAdmin = false,
  compact = false,
  onRenewClick,
  className,
}: ProMemberCardProps) {
  const isLifetime = isLifetimeProExpiry(proExpiresAt);
  const remainingDays = getProRemainingDays(proExpiresAt);

  const expiryBadgeText = isAdmin
    ? "Quản trị viên · Không giới hạn"
    : isLifetime
      ? "Thành viên Trọn đời ♾️"
      : remainingDays !== null
        ? `Còn ${remainingDays} ngày`
        : "Đang hoạt động";

  const expirySubText = isAdmin
    ? "Toàn quyền trải nghiệm TingVí Pro"
    : isLifetime
      ? "Dùng mãi mãi không lo gia hạn"
      : proExpiresAt
        ? `Hạn đến ${formatProExpiryDateVn(proExpiresAt)}`
        : "Tài khoản TingVí Pro VIP";

  if (compact) {
    return (
      <Link
        href="/pro"
        className={cn(
          "group relative block overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-[#FEF3C7] via-[#FFF8E1] to-[#E8FBF3] p-4 shadow-[0_5px_0_0_rgba(245,158,11,0.18)] transition-transform active:scale-[0.99] dark:border-amber-700/80 dark:from-[#362814] dark:via-[#262019] dark:to-[#132C24]",
          className
        )}
      >
        {/* Hiệu ứng ánh sáng lướt nhẹ GPU */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-pro-shimmer dark:via-amber-200/15"
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-white/90 shadow-xs dark:border-amber-700 dark:bg-amber-950/60">
              <TingViMascot
                variant="happy"
                equipped={{ hat: "hat_crown", accessory: "acc_wings" }}
                className="size-11"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-black text-amber-950 dark:text-amber-100">
                  TingVí Pro
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-2 py-0.5 text-[10px] font-black text-amber-950">
                  <Crown className="size-2.5" />
                  PRO
                </span>
              </div>
              <p className="truncate text-xs font-extrabold text-amber-800 dark:text-amber-300">
                {expiryBadgeText}
              </p>
            </div>
          </div>

          <ChevronRight className="size-5 shrink-0 text-amber-700 transition-transform group-hover:translate-x-0.5 dark:text-amber-300" />
        </div>
      </Link>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-[#FEF3C7] via-[#FFFDF5] to-[#E8FBF3] p-5 sm:p-6 shadow-[0_8px_0_0_rgba(245,158,11,0.18)] dark:border-amber-700/80 dark:from-[#362814] dark:via-[#221E18] dark:to-[#132C24]",
        className
      )}
    >
      {/* Shimmer lướt nhẹ GPU */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent animate-pro-shimmer dark:via-amber-200/12"
      />

      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/80 bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-300 px-3 py-0.5 text-xs font-black text-amber-950 shadow-xs">
              <Crown className="size-3.5" />
              <span>PRO 👑</span>
            </div>

            <h2 className="truncate text-xl sm:text-2xl font-black tracking-tight text-amber-950 dark:text-amber-50">
              {displayName?.trim() || "Thành viên TingVí"}
            </h2>
            <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
              {expiryBadgeText}
            </p>
            <p className="text-xs font-bold text-amber-800/85 dark:text-amber-200/80">
              {expirySubText}
            </p>
          </div>

          <div className="flex size-20 sm:size-24 shrink-0 items-center justify-center rounded-3xl border-2 border-amber-300 bg-white/85 shadow-sm dark:border-amber-700 dark:bg-amber-950/50">
            <TingViMascot
              variant="happy"
              equipped={{ hat: "hat_crown", accessory: "acc_wings" }}
              animated
              className="size-18 sm:size-22"
            />
          </div>
        </div>

        {onRenewClick && !isLifetime && (
          <Button
            type="button"
            size="default"
            onClick={onRenewClick}
            className="w-full border-amber-500 border-b-amber-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-amber-950 hover:brightness-105 font-black"
          >
            <Sparkles className="size-4" />
            <span>Gia hạn thêm / Nâng lên Trọn đời</span>
          </Button>
        )}
      </div>
    </div>
  );
}
