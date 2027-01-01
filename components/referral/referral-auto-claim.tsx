"use client";

import * as React from "react";
import {
  clearPendingReferralCode,
  normalizeReferralCode,
  readPendingReferralCode,
  savePendingReferralCode,
} from "@/src/lib/referral";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { notifyCoinReward } from "@/components/mascot/mascot-context";

interface ReferralAutoClaimProps {
  userId: string;
  onboardingCompleted: boolean;
}

/**
 * Tự động lưu `?ref=...` từ URL (nếu có) và nhận thưởng +50 Xu cho tài khoản
 * đã hoàn tất chào tân thủ (tài khoản mới sẽ nhận ngay trong bước 3 Chào tân thủ).
 */
export function ReferralAutoClaim({
  userId,
  onboardingCompleted,
}: ReferralAutoClaimProps) {
  const claimedRef = React.useRef(false);

  React.useEffect(() => {
    if (!userId || typeof window === "undefined") return;

    // 1. Lưu ?ref=... nếu vừa mở link giới thiệu trực tiếp khi đã đăng nhập
    const params = new URLSearchParams(window.location.search);
    const urlRef = normalizeReferralCode(params.get("ref"));
    if (urlRef) {
      savePendingReferralCode(urlRef);
      params.delete("ref");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }

    // 2. Nếu chưa xong chào tân thủ -> để bước 3 Onboarding nhận thưởng chung luôn
    if (!onboardingCompleted || claimedRef.current) return;

    const pendingCode = readPendingReferralCode();
    if (!pendingCode) return;

    claimedRef.current = true;
    fetch("/api/referral/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: pendingCode }),
    })
      .then((res) => res.json().catch(() => null))
      .then((json) => {
        if (!json) return;
        clearPendingReferralCode();
        if (json.claimed) {
          triggerSparkleBurst();
          const grantedPts = Number(json.reward_coins ?? 20);
          notifyCoinReward({
            granted: grantedPts,
            ting_coins:
              typeof json.ting_coins === "number" ? json.ting_coins : undefined,
            label: `+${grantedPts} Điểm Ting quà mời bạn bè!`,
          });
        }
      })
      .catch(() => {
        // Bỏ qua lỗi mạng nền
      });
  }, [userId, onboardingCompleted]);

  return null;
}
