"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  buildProWelcomeStorageKey,
  buildWheelTourSeenKey,
  getProTourDefinition,
  PRO_TOUR_KEYS,
  shouldShowProWelcomeModal,
  shouldShowWheelTourPrompt,
  type ProTourDefinition,
  type ProTourKey,
  type ProTourStep,
} from "@/src/lib/pro-tour-steps";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { ProSpotlightOverlay } from "./pro-spotlight-overlay";
import { ProWelcomeModal } from "./pro-welcome-modal";

export interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ProTourContextValue {
  activeTour: ProTourKey | null;
  activeDefinition: ProTourDefinition | null;
  currentStepIndex: number;
  currentStep: ProTourStep | null;
  totalSteps: number;
  targetRect: SpotlightRect | null;
  searchingTarget: boolean;
  /** True khi bước hiện tại đang chiếu sáng phần tử nằm bên trong Dialog Cửa hàng Điểm Ting */
  isDialogTourStep: boolean;
  /** True khi user lần đầu đủ >= 50 Điểm Ting và chưa xem hướng dẫn quay thưởng */
  showWheelTourPrompt: boolean;
  startTour: (tourKey: ProTourKey) => void;
  nextStep: () => void;
  prevStep: () => void;
  endTour: () => void;
  tryCurrentFeature: () => void;
  markCurrentProWelcomeSeen: (overrideExpiresAt?: string | null) => void;
  markWheelTourSeen: () => void;
}

const DEFAULT_TOUR_CONTEXT: ProTourContextValue = {
  activeTour: null,
  activeDefinition: null,
  currentStepIndex: 0,
  currentStep: null,
  totalSteps: 0,
  targetRect: null,
  searchingTarget: false,
  isDialogTourStep: false,
  showWheelTourPrompt: false,
  startTour: () => {},
  nextStep: () => {},
  prevStep: () => {},
  endTour: () => {},
  tryCurrentFeature: () => {},
  markCurrentProWelcomeSeen: () => {},
  markWheelTourSeen: () => {},
};

const ProTourContext =
  React.createContext<ProTourContextValue>(DEFAULT_TOUR_CONTEXT);

const TARGET_SEARCH_TIMEOUT_MS = 1800;

function parseRouteTarget(route: string): {
  pathname: string;
  params: Array<[string, string]>;
} {
  const [rawPath, rawQuery = ""] = route.split("?");
  const pathname = rawPath || "/";
  const params = Array.from(new URLSearchParams(rawQuery).entries());
  return { pathname, params };
}

function doesRouteMatch(
  currentPathname: string,
  currentSearch: string,
  targetRoute: string
): boolean {
  const target = parseRouteTarget(targetRoute);
  if (currentPathname !== target.pathname) return false;
  if (target.params.length === 0) return true;
  const currentParams = new URLSearchParams(currentSearch);
  return target.params.every(([k, v]) => currentParams.get(k) === v);
}

function findVisibleTourElement(tourId: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const safeId = tourId.replace(/"/g, '\\"');
  const nodes = document.querySelectorAll<HTMLElement>(
    `[data-tour-id="${safeId}"]`
  );
  for (const el of Array.from(nodes)) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

function readSeenKeysByPrefix(prefix: string): Set<string> {
  const keys = new Set<string>();
  if (typeof window === "undefined") return keys;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        if (window.localStorage.getItem(k) === "1") {
          keys.add(k);
        }
      }
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
  return keys;
}

function writeSeenFlag(storageKey: string): void {
  if (!storageKey || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, "1");
  } catch {
    // Bỏ qua
  }
}

function SearchParamsWatcher({
  onChange,
}: {
  onChange: (search: string) => void;
}) {
  const searchParams = useSearchParams();
  const serialized = searchParams.toString();

  React.useEffect(() => {
    onChange(serialized);
  }, [serialized, onChange]);

  return null;
}

interface ProTourProviderProps {
  userId: string;
  isOnboardingOpen?: boolean;
  children: React.ReactNode;
}

export function ProTourProvider({
  userId,
  isOnboardingOpen = false,
  children,
}: ProTourProviderProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { isPro, isAdmin, proExpiresAt } = usePro();
  const {
    tingCoins,
    rewardShopOpen,
    setRewardShopOpen,
    setRewardShopTab,
  } = useMascot();

  const [searchString, setSearchString] = React.useState("");
  const [activeTour, setActiveTour] = React.useState<ProTourKey | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = React.useState(0);
  const [targetRect, setTargetRect] = React.useState<SpotlightRect | null>(
    null
  );
  const [searchingTarget, setSearchingTarget] = React.useState(false);

  const [welcomeOpen, setWelcomeOpen] = React.useState(false);
  const [welcomeStorageKey, setWelcomeStorageKey] = React.useState<string>("");
  const [wheelTourDismissed, setWheelTourDismissed] = React.useState(true);

  const sessionKey = userId ? `tingvi_active_pro_tour_${userId}` : "";

  const activeDefinition = activeTour ? getProTourDefinition(activeTour) : null;
  const currentStep = activeDefinition?.steps[currentStepIndex] ?? null;
  const totalSteps = activeDefinition?.steps.length ?? 0;

  const isDialogTourStep = Boolean(
    activeTour &&
      currentStep &&
      (currentStep.rewardShopAction === "open_wheel" ||
        currentStep.rewardShopAction === "open_direct")
  );

  // Kiểm tra trạng thái gợi ý xem hướng dẫn quay thưởng khi lần đầu đạt >= 50 Điểm Ting
  React.useEffect(() => {
    if (!userId) {
      setWheelTourDismissed(true);
      return;
    }
    const seen = readSeenKeysByPrefix("tingvi_wheel_tour_seen_");
    const res = shouldShowWheelTourPrompt({
      userId,
      tingCoins,
      seenKeys: seen,
    });
    setWheelTourDismissed(!res.show);
  }, [userId, tingCoins]);

  const showWheelTourPrompt =
    !wheelTourDismissed &&
    !isOnboardingOpen &&
    activeTour === null &&
    tingCoins >= 50;

  const markWheelTourSeen = React.useCallback(() => {
    const key = buildWheelTourSeenKey(userId);
    if (key) {
      writeSeenFlag(key);
    }
    setWheelTourDismissed(true);
  }, [userId]);

  const markCurrentProWelcomeSeen = React.useCallback(
    (overrideExpiresAt?: string | null) => {
      const targetExpiry =
        overrideExpiresAt !== undefined ? overrideExpiresAt : proExpiresAt;
      const key = buildProWelcomeStorageKey(userId, targetExpiry);
      if (key) {
        writeSeenFlag(key);
      }
      setWelcomeOpen(false);
    },
    [userId, proExpiresAt]
  );

  // Khôi phục tour đang dở trong cùng phiên nếu trình duyệt tự refresh nhẹ
  React.useEffect(() => {
    if (!sessionKey || typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(sessionKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        tourKey?: ProTourKey;
        stepIndex?: number;
      };
      if (parsed.tourKey && PRO_TOUR_KEYS.includes(parsed.tourKey)) {
        const def = getProTourDefinition(parsed.tourKey);
        const safeIdx = Math.max(
          0,
          Math.min(def.steps.length - 1, Math.trunc(parsed.stepIndex ?? 0))
        );
        setActiveTour(parsed.tourKey);
        setCurrentStepIndex(safeIdx);
      }
    } catch {
      // Bỏ qua dữ liệu cũ
    }
  }, [sessionKey]);

  // Đồng bộ sessionStorage theo trạng thái tour
  React.useEffect(() => {
    if (!sessionKey || typeof window === "undefined") return;
    try {
      if (activeTour) {
        window.sessionStorage.setItem(
          sessionKey,
          JSON.stringify({ tourKey: activeTour, stepIndex: currentStepIndex })
        );
      } else {
        window.sessionStorage.removeItem(sessionKey);
      }
    } catch {
      // Bỏ qua
    }
  }, [sessionKey, activeTour, currentStepIndex]);

  // Tự động bật ProWelcomeModal 1 lần duy nhất mỗi khi người dùng vừa kích hoạt / gia hạn Pro
  React.useEffect(() => {
    if (rewardShopOpen) return;
    const seen = readSeenKeysByPrefix("tingvi_pro_welcome_seen_");
    const decision = shouldShowProWelcomeModal({
      userId,
      isPro,
      isAdmin,
      proExpiresAt,
      seenKeys: seen,
      isOnboardingOpen,
      isTourActive: activeTour !== null,
      pathname,
    });

    if (decision.show && decision.storageKey) {
      const timer = window.setTimeout(() => {
        setWelcomeStorageKey(decision.storageKey);
        setWelcomeOpen(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [
    userId,
    isPro,
    isAdmin,
    proExpiresAt,
    isOnboardingOpen,
    activeTour,
    pathname,
    rewardShopOpen,
  ]);

  const startTour = React.useCallback(
    (tourKey: ProTourKey) => {
      if (tourKey === "full_pro") {
        markCurrentProWelcomeSeen();
      }
      if (tourKey === "rewards_wheel_guide") {
        markWheelTourSeen();
      }
      setWelcomeOpen(false);
      setActiveTour(tourKey);
      setCurrentStepIndex(0);
      setTargetRect(null);
      setSearchingTarget(true);
      playCoinTing();
    },
    [markCurrentProWelcomeSeen, markWheelTourSeen]
  );

  const endTour = React.useCallback(() => {
    setActiveTour(null);
    setCurrentStepIndex(0);
    setTargetRect(null);
    setSearchingTarget(false);
  }, []);

  const nextStep = React.useCallback(() => {
    if (!activeDefinition) return;
    if (currentStepIndex + 1 >= activeDefinition.steps.length) {
      playPiggyComplete();
      triggerSparkleBurst();
      const finishedKey = activeTour;
      endTour();
      const finishText =
        finishedKey === "rewards_wheel_guide"
          ? "Bạn đã nắm gọn cách quay quà & đổi Điểm Ting rồi đó! 🎉"
          : finishedKey === "payout_tracking"
            ? "Yên tâm theo dõi tiến độ nhận quà ngay trên Chuông nhé! 🔔"
            : "Tuyệt vời! Bạn đã nắm gọn các tính năng Pro rồi đó 🎉";
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: finishText },
        })
      );
      return;
    }
    playCoinTing();
    setTargetRect(null);
    setSearchingTarget(true);
    setCurrentStepIndex((idx) => idx + 1);
  }, [activeDefinition, activeTour, currentStepIndex, endTour]);

  const prevStep = React.useCallback(() => {
    if (currentStepIndex <= 0) return;
    playCoinTing();
    setTargetRect(null);
    setSearchingTarget(true);
    setCurrentStepIndex((idx) => Math.max(0, idx - 1));
  }, [currentStepIndex]);

  const tryCurrentFeature = React.useCallback(() => {
    const tourId = currentStep?.targetTourId;
    endTour();
    if (tourId) {
      window.requestAnimationFrame(() => {
        const el = findVisibleTourElement(tourId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus?.({ preventScroll: true });
        }
      });
    }
    window.dispatchEvent(
      new CustomEvent("tingvi:toast", {
        detail: { text: "Đang ở đúng vị trí rồi — bạn chạm thử ngay nhé!" },
      })
    );
  }, [currentStep, endTour]);

  // Hỗ trợ nhấn Escape để thoát tour an toàn
  React.useEffect(() => {
    if (!activeTour) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        endTour();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTour, endTour]);

  // Điều khiển tự mở/chuyển tab Cửa hàng Điểm Ting + Điều hướng route + Tìm phần tử đích bằng MutationObserver (timeout 1800ms)
  React.useEffect(() => {
    if (!activeTour || !currentStep) {
      setTargetRect(null);
      setSearchingTarget(false);
      return;
    }

    // 1. Điều khiển mở / chuyển tab / đóng Cửa hàng Điểm Ting nếu bước yêu cầu
    if (currentStep.rewardShopAction === "open_wheel") {
      setRewardShopTab("wheel");
      setRewardShopOpen(true);
    } else if (currentStep.rewardShopAction === "open_direct") {
      setRewardShopTab("pro");
      setRewardShopOpen(true);
    } else if (currentStep.rewardShopAction === "close") {
      setRewardShopOpen(false);
    }

    // 2. Điều hướng sang trang đích (trừ khi bước đó chạy ngay trong Dialog ở trang hiện tại)
    const needsRouteSwitch =
      !currentStep.stayOnCurrentRoute &&
      !doesRouteMatch(pathname, searchString, currentStep.route);

    if (needsRouteSwitch) {
      setTargetRect(null);
      setSearchingTarget(true);
      router.push(currentStep.route);
      const navFallbackTimer = window.setTimeout(() => {
        setSearchingTarget(false);
      }, TARGET_SEARCH_TIMEOUT_MS);
      return () => window.clearTimeout(navFallbackTimer);
    }

    let cancelled = false;
    let foundEl: HTMLElement | null = null;
    let observer: MutationObserver | null = null;
    let resizeObs: ResizeObserver | null = null;
    let rafId: number | null = null;
    const settleTimers: number[] = [];

    const measureElement = (el: HTMLElement) => {
      if (cancelled) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    const handleViewportChange = () => {
      if (foundEl && document.contains(foundEl)) {
        measureElement(foundEl);
      } else {
        const reFound = findVisibleTourElement(currentStep.targetTourId);
        if (reFound) {
          foundEl = reFound;
          measureElement(reFound);
        }
      }
    };

    const lockOntoTarget = (el: HTMLElement) => {
      if (cancelled || foundEl === el) return;
      foundEl = el;
      setSearchingTarget(false);

      if (observer) {
        observer.disconnect();
        observer = null;
      }

      try {
        el.scrollIntoView({
          behavior: "smooth",
          block: "center",
          inline: "nearest",
        });
      } catch {
        // Bỏ qua nếu trình duyệt cũ không hỗ trợ smooth options
      }

      measureElement(el);

      // Đo lại nhiều nhịp khi dialog mở / smooth scroll đang trượt ổn định
      for (const delay of [100, 240, 420, 680]) {
        const t = window.setTimeout(() => {
          if (!cancelled && foundEl) measureElement(foundEl);
        }, delay);
        settleTimers.push(t);
      }

      window.addEventListener("scroll", handleViewportChange, {
        capture: true,
        passive: true,
      });
      window.addEventListener("resize", handleViewportChange, {
        passive: true,
      });

      if (typeof ResizeObserver !== "undefined") {
        resizeObs = new ResizeObserver(() => {
          if (foundEl) measureElement(foundEl);
        });
        resizeObs.observe(el);
      }
    };

    const tryFind = () => {
      if (cancelled || foundEl) return;
      const el = findVisibleTourElement(currentStep.targetTourId);
      if (el) {
        lockOntoTarget(el);
      }
    };

    setSearchingTarget(true);
    rafId = window.requestAnimationFrame(tryFind);

    if (typeof MutationObserver !== "undefined" && document.body) {
      observer = new MutationObserver(() => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(tryFind);
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "data-tour-id", "data-open"],
      });
    }

    // Timeout cứng tối đa 1800ms: không tìm thấy vẫn hiển thị thẻ căn giữa gọn gàng
    const timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      if (!foundEl) {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        setSearchingTarget(false);
        setTargetRect(null);
      }
    }, TARGET_SEARCH_TIMEOUT_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      for (const t of settleTimers) window.clearTimeout(t);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      if (resizeObs) resizeObs.disconnect();
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [
    activeTour,
    currentStep,
    pathname,
    searchString,
    router,
    setRewardShopOpen,
    setRewardShopTab,
  ]);

  const value = React.useMemo<ProTourContextValue>(
    () => ({
      activeTour,
      activeDefinition,
      currentStepIndex,
      currentStep,
      totalSteps,
      targetRect,
      searchingTarget,
      isDialogTourStep,
      showWheelTourPrompt,
      startTour,
      nextStep,
      prevStep,
      endTour,
      tryCurrentFeature,
      markCurrentProWelcomeSeen,
      markWheelTourSeen,
    }),
    [
      activeTour,
      activeDefinition,
      currentStepIndex,
      currentStep,
      totalSteps,
      targetRect,
      searchingTarget,
      isDialogTourStep,
      showWheelTourPrompt,
      startTour,
      nextStep,
      prevStep,
      endTour,
      tryCurrentFeature,
      markCurrentProWelcomeSeen,
      markWheelTourSeen,
    ]
  );

  return (
    <ProTourContext.Provider value={value}>
      <React.Suspense fallback={null}>
        <SearchParamsWatcher onChange={setSearchString} />
      </React.Suspense>

      {children}

      <ProSpotlightOverlay />

      <ProWelcomeModal
        open={welcomeOpen && !activeTour && !isOnboardingOpen}
        proExpiresAt={proExpiresAt}
        onDismiss={() => {
          if (welcomeStorageKey) writeSeenFlag(welcomeStorageKey);
          setWelcomeOpen(false);
        }}
        onStartTour={() => {
          if (welcomeStorageKey) writeSeenFlag(welcomeStorageKey);
          setWelcomeOpen(false);
          startTour("full_pro");
        }}
      />
    </ProTourContext.Provider>
  );
}

export function useProTour(): ProTourContextValue {
  return React.useContext(ProTourContext);
}
