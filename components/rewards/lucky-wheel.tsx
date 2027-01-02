"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Info,
  Landmark,
  Loader2,
  RotateCw,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  computeWheelStopRotation,
  getMissWheelMessage,
  getWheelDisplayPrizes,
  isMissPrizeType,
  isRealPrizeType,
  WHEEL_PAYOUT_SCHEDULE_TEXT,
  type UnclaimedWinSpinDTO,
  type WheelPayoutRequestDTO,
  type WheelPrizeDTO,
  type WheelStateDTO,
} from "@/src/lib/lucky-wheel";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PayoutClaimDialog,
  type PayoutClaimTarget,
} from "./payout-claim-dialog";
import { TingCoinIcon } from "./ting-coin-badge";

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

const EMPTY_WHEEL_STATE: WheelStateDTO = {
  prizes: [],
  ting_coins: 0,
  mascot_xp: 0,
  mascot_stage: 0,
  spins_today: 0,
  max_daily_spins: 2,
  remaining_spins_today: 0,
  spin_cost: 50,
  active_days: 0,
  unclaimed_spins: [],
  payout_requests: [],
  saved_bank: {
    bank_bin: null,
    bank_account_no: null,
    bank_account_name: null,
  },
};

function getSliceVisual(prize: WheelPrizeDTO): {
  fill: string;
  textColor: string;
  iconColor: string;
  isMiss: boolean;
  isReal: boolean;
} {
  const prizeType = prize.prize_type ?? prize.reward_type;
  // Tông xanh ngọc – kem – vàng sang trọng (không cầu vồng gắt)
  if (isMissPrizeType(prizeType)) {
    return {
      fill: prize.code === "miss_2" ? "#EAE5D9" : "#F5F2EA",
      textColor: "#475569",
      iconColor: "#64748B",
      isMiss: true,
      isReal: false,
    };
  }
  if (isRealPrizeType(prizeType)) {
    return {
      fill: "url(#tingvi-wheel-gold)",
      textColor: "#FFFFFF",
      iconColor: "#FFFBEB",
      isMiss: false,
      isReal: true,
    };
  }
  if (prizeType === "pro_days") {
    return {
      fill: prize.code === "pro_30d" ? "#1E293B" : "#312E81",
      textColor: "#F8FAFC",
      iconColor: prize.code === "pro_30d" ? "#E2E8F0" : "#E0E7FF",
      isMiss: false,
      isReal: false,
    };
  }
  if (prizeType === "shield") {
    return {
      fill: "#14B8A6",
      textColor: "#FFFFFF",
      iconColor: "#F0FDFA",
      isMiss: false,
      isReal: false,
    };
  }
  return {
    fill: prize.code === "points_30" ? "#0F766E" : "#10B981",
    textColor: "#FFFFFF",
    iconColor: "#ECFDF5",
    isMiss: false,
    isReal: false,
  };
}

/**
 * Icon SVG nét mảnh đồng nhất hệ Lucide cho 8 lát vòng quay.
 * 2 ô trượt dùng biểu tượng trung tính (Clover & Sparkles), tuyệt đối không dùng mũi tên xoay vòng.
 */
function WheelSliceVectorIcon({
  prize,
  color,
}: {
  prize: WheelPrizeDTO;
  color: string;
}) {
  const prizeType = prize.prize_type ?? prize.reward_type;
  const strokeProps = {
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (isMissPrizeType(prizeType)) {
    if (prize.code === "miss_2") {
      // Sparkles tinh tế
      return (
        <g {...strokeProps}>
          <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z" />
          <path d="M19 16v3M17.5 17.5h3" />
        </g>
      );
    }
    // Cỏ 4 lá (Clover) dịu mắt
    return (
      <g {...strokeProps}>
        <circle cx="9.2" cy="9.2" r="3" />
        <circle cx="14.8" cy="9.2" r="3" />
        <circle cx="9.2" cy="14.8" r="3" />
        <circle cx="14.8" cy="14.8" r="3" />
        <path d="M12 17.5v3.5" />
      </g>
    );
  }

  if (isRealPrizeType(prizeType)) {
    return (
      <g {...strokeProps}>
        <rect width="20" height="12" x="2" y="6" rx="2" />
        <circle cx="12" cy="12" r="2.2" />
        <path d="M6 12h.01M18 12h.01" />
      </g>
    );
  }

  if (prizeType === "pro_days") {
    if (prize.code === "pro_30d") {
      return (
        <g {...strokeProps}>
          <path d="M11.56 3.27a.5.5 0 0 1 .88 0L15.39 8.87a1 1 0 0 0 1.52.29L21.18 5.5a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52l4.27 3.66a1 1 0 0 0 1.52-.29z" />
          <path d="M5 20.5h14" />
        </g>
      );
    }
    return (
      <g {...strokeProps}>
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </g>
    );
  }

  if (prizeType === "shield") {
    return (
      <g {...strokeProps}>
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.68 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      </g>
    );
  }

  if (prize.code === "points_30") {
    return (
      <g {...strokeProps}>
        <path d="M6 3h12l4 6-10 12L2 9z" />
        <path d="M2 9h20" />
        <path d="M12 21 8.5 9 11 3" />
        <path d="M12 21 15.5 9 13 3" />
      </g>
    );
  }

  return (
    <g {...strokeProps}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9 9.5h6" />
      <path d="M12 9.5v6" />
    </g>
  );
}

function formatShortTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

interface LuckyWheelProps {
  onFeedback?: (fb: { type: "success" | "error"; text: string } | null) => void;
  onSwitchToDirect?: () => void;
}

export function LuckyWheel({
  onFeedback,
  onSwitchToDirect,
}: LuckyWheelProps) {
  const { refreshProStatus } = usePro();
  const { syncRewardBalances, triggerMascotExcited } = useMascot();

  const [state, setState] = React.useState<WheelStateDTO>(EMPTY_WHEEL_STATE);
  const [loading, setLoading] = React.useState(true);
  const [serverWheelReady, setServerWheelReady] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [spinning, setSpinning] = React.useState(false);
  const [rotationDeg, setRotationDeg] = React.useState(0);
  const [spinError, setSpinError] = React.useState<string | null>(null);
  const [winBanner, setWinBanner] = React.useState<{
    text: string;
    tone: "win" | "miss";
  } | null>(null);
  const [winAction, setWinAction] = React.useState<
    | { kind: "direct"; label: string }
    | { kind: "points"; label: string }
    | null
  >(null);
  const spinButtonRef = React.useRef<HTMLButtonElement>(null);
  const [claimTarget, setClaimTarget] = React.useState<PayoutClaimTarget | null>(
    null
  );
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const spinTimerRef = React.useRef<number | null>(null);
  const displayPrizes = React.useMemo(
    () => getWheelDisplayPrizes(state.prizes),
    [state.prizes]
  );

  const loadWheel = React.useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true);
        setLoadError(null);
        setSpinError(null);
      }
      try {
        const res = await fetch("/api/rewards/wheel", { cache: "no-store" });
        const json = (await res
          .json()
          .catch(() => null)) as (Partial<WheelStateDTO> & { error?: string }) | null;

        if (!res.ok || !json) {
          setServerWheelReady(false);
          setLoadError(
            toFriendlyErrorMessage(
              json?.error ?? { status: res.status },
              "Chưa tải được danh sách quà. Bạn thử lại nhé."
            )
          );
          return;
        }

        const nextPrizes = Array.isArray(json.prizes) ? json.prizes : [];
        if (nextPrizes.length === 0) {
          setServerWheelReady(false);
          setLoadError("Danh sách quà vòng quay đang được cập nhật. Bạn thử lại sau nhé.");
          return;
        }

        const nextState: WheelStateDTO = {
          ...EMPTY_WHEEL_STATE,
          ...json,
          prizes: nextPrizes,
          unclaimed_spins: Array.isArray(json.unclaimed_spins)
            ? json.unclaimed_spins
            : [],
          payout_requests: Array.isArray(json.payout_requests)
            ? json.payout_requests
            : [],
          saved_bank: json.saved_bank ?? EMPTY_WHEEL_STATE.saved_bank,
        };
        setState(nextState);
        setServerWheelReady(true);
        setLoadError(null);
        syncRewardBalances({
          tingCoins: nextState.ting_coins,
          mascotXp: nextState.mascot_xp,
          mascotStage: nextState.mascot_stage,
        });
      } catch (err) {
        setServerWheelReady(false);
        setLoadError(
          toFriendlyErrorMessage(
            err,
            "Chưa tải được danh sách quà. Bạn thử lại nhé."
          )
        );
      } finally {
        setLoading(false);
      }
    },
    [syncRewardBalances]
  );

  React.useEffect(() => {
    void loadWheel();
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, [loadWheel]);

  async function handleSpin() {
    if (!serverWheelReady || spinning) return;
    setSpinError(null);
    setWinBanner(null);
    setWinAction(null);
    onFeedback?.(null);

    if (state.remaining_spins_today <= 0) {
      setSpinError(
        `Hôm nay bạn đã dùng hết ${state.max_daily_spins} lượt quay. Quay lại ngày mai nhé.`
      );
      return;
    }

    if (state.ting_coins < state.spin_cost) {
      const missing = Math.max(0, state.spin_cost - state.ting_coins);
      setSpinError(
        `Cần thêm ${missing} Điểm Ting để quay (phí ${state.spin_cost} Điểm Ting / lượt).`
      );
      return;
    }

    setSpinning(true);
    playCoinTing();

    try {
      const res = await fetch("/api/rewards/wheel/spin", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setSpinning(false);
        setSpinError(
          toFriendlyErrorMessage(
            json.error ?? { status: res.status },
            "Chưa quay thưởng được lúc này, bạn thử lại nhé."
          )
        );
        return;
      }

      const prize = json.prize as WheelPrizeDTO;
      const prizeIdx = Number(json.prizeIndex ?? 0);
      const totalSlices = displayPrizes.length;
      const nextRot = computeWheelStopRotation(
        rotationDeg,
        prizeIdx,
        totalSlices,
        5
      );

      setRotationDeg(nextRot);

      // Đợi đĩa dừng hẳn rồi mới hiển thị kết quả.
      spinTimerRef.current = window.setTimeout(async () => {
        setSpinning(false);

        const prizeType = prize.prize_type ?? prize.reward_type;
        const missed = Boolean(json.isMiss) || isMissPrizeType(prizeType);

        syncRewardBalances({
          tingCoins: Number(json.ting_coins),
          streakFreezes: Number(json.streak_freezes),
          mascotXp: Number(json.mascot_xp),
          mascotStage: Number(json.mascot_stage),
        });

        if (missed) {
          setWinBanner({
            text: json.message || getMissWheelMessage(prize.code),
            tone: "miss",
          });
          setWinAction(null);
        } else {
          playPiggyComplete();
          triggerSparkleBurst();
          triggerMascotExcited();

          setWinBanner({
            text: json.message || `Chúc mừng bạn trúng ${prize.name}!`,
            tone: "win",
          });

          if (prizeType === "pro_days" || prizeType === "shield") {
            setWinAction({
              kind: "direct",
              label: "Xem mục Đổi quà",
            });
            if (prizeType === "pro_days") {
              await refreshProStatus();
            }
          } else if (prizeType === "points") {
            setWinAction({
              kind: "points",
              label: "Quay tiếp",
            });
          }

          if (json.requiresPayout && json.spinId) {
            setClaimTarget({
              spinId: String(json.spinId),
              prizeName: prize.name,
              rewardType: prizeType,
              amount: Number(prize.reward_value ?? 0),
            });
          }
        }

        window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
        void loadWheel({ silent: true });
      }, 4050);
    } catch (err) {
      setSpinning(false);
      setSpinError(
        toFriendlyErrorMessage(err, "Lỗi kết nối máy chủ. Bạn thử lại nhé.")
      );
    }
  }

  async function handleCopyNote(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    playCoinTing();
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 2000);
  }

  const prizes = displayPrizes;
  const sliceAngle = 360 / prizes.length;
  const hasDailySpinsLeft = state.remaining_spins_today > 0;
  const missingSpinPoints = Math.max(0, state.spin_cost - state.ting_coins);
  const canSpin =
    serverWheelReady &&
    !spinning &&
    hasDailySpinsLeft &&
    missingSpinPoints === 0;
  const spinCostLabel =
    state.spin_cost > 0 ? `${state.spin_cost} Điểm Ting / lượt` : "Miễn phí";

  // Trạng thái đang tải lần đầu
  if (loading && !serverWheelReady) {
    return (
      <div className="flex flex-col items-center space-y-3 py-4">
        <Skeleton className="h-7 w-full rounded-xl" />
        <Skeleton className="size-[268px] rounded-full sm:size-[284px]" />
        <Skeleton className="h-4 w-48 rounded-full" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    );
  }

  // Trạng thái lỗi chuẩn UX: khóa hoàn toàn đĩa quay, chỉ hiện khối lỗi + nút Thử lại
  if (!serverWheelReady || loadError) {
    return (
      <div className="rounded-2xl border border-border/80 bg-muted/25 px-4 py-8 text-center space-y-3">
        <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-400">
          <AlertCircle className="size-5" strokeWidth={1.9} />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-foreground">
            Chưa tải được vòng quay
          </p>
          <p className="mx-auto max-w-[260px] text-xs leading-relaxed text-muted-foreground">
            {loadError || "Chưa tải được danh sách quà. Bạn thử lại nhé."}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => void loadWheel()}
          className="rounded-xl px-4 font-bold"
        >
          <RotateCw className="size-3.5" strokeWidth={2} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Thanh thông tin gọn ngay dưới 2 tab: Trái = giá quay, Phải = lượt còn lại trong ngày */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl border border-border/80 bg-muted/35 px-3 py-2 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-foreground tabular-nums">
          <TingCoinIcon size={15} />
          <span>{spinCostLabel}</span>
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            hasDailySpinsLeft
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-muted-foreground"
          )}
        >
          {hasDailySpinsLeft
            ? `Còn ${state.remaining_spins_today}/${state.max_daily_spins} lượt hôm nay`
            : "Hết lượt hôm nay · Quay lại ngày mai"}
        </span>
      </div>

      {spinError && (
        <Alert
          variant="destructive"
          className="rounded-xl border py-2.5"
        >
          <AlertCircle className="size-4" strokeWidth={1.9} />
          <AlertDescription className="text-xs font-semibold leading-snug">
            {spinError}
          </AlertDescription>
        </Alert>
      )}

      {winBanner && (
        <Alert
          className={cn(
            "rounded-xl border py-2.5",
            winBanner.tone === "miss"
              ? "border-border bg-muted/50 text-foreground"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-100"
          )}
        >
          {winBanner.tone === "miss" ? (
            <Info
              className="size-4 text-muted-foreground"
              strokeWidth={1.9}
            />
          ) : (
            <CheckCircle2
              className="size-4 text-emerald-600 dark:text-emerald-400"
              strokeWidth={1.9}
            />
          )}
          <AlertDescription className="space-y-2 text-xs font-semibold">
            <p>{winBanner.text}</p>
            {winAction && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => {
                  if (winAction.kind === "direct") {
                    onSwitchToDirect?.();
                    setWinBanner(null);
                    setWinAction(null);
                  } else if (canSpin) {
                    setWinBanner(null);
                    setWinAction(null);
                    spinButtonRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                    spinButtonRef.current?.focus();
                  } else {
                    onSwitchToDirect?.();
                  }
                }}
                className="rounded-lg font-bold"
              >
                <span>{winAction.label}</span>
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Đĩa Vòng quay 8 ô gọn trong 1 màn hình mobile + hệ icon SVG nét mảnh */}
      <div className="space-y-2.5">
        <div className="relative mx-auto flex w-full flex-col items-center pt-0.5">
          <div
            aria-hidden="true"
            className="relative z-20 -mb-3 drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
          >
            <svg width="26" height="28" viewBox="0 0 30 32" fill="none">
              <path
                d="M15 30L3.5 9.5C1.5 5.8 4.2 1.5 8.4 1.5H21.6C25.8 1.5 28.5 5.8 26.5 9.5L15 30Z"
                fill="#D97706"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <circle cx="15" cy="10" r="3.2" fill="#FEF08A" />
            </svg>
          </div>

          <div className="relative rounded-full border-[3px] border-emerald-500/35 bg-gradient-to-b from-[#FCFBF7] to-[#EFECE3] p-1.5 shadow-[0_8px_22px_rgba(15,23,42,0.1)] dark:border-emerald-400/30 dark:from-slate-900 dark:to-slate-950">
            <div className="relative">
              <div
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transition: spinning
                    ? "transform 4s cubic-bezier(0.12, 0.85, 0.22, 1)"
                    : "none",
                }}
                className="size-[268px] sm:size-[284px] will-change-transform"
              >
                <svg
                  viewBox="0 0 320 320"
                  className="size-full select-none"
                  role="img"
                  aria-label="Vòng quay may mắn 8 ô TingVí"
                >
                  <defs>
                    <linearGradient
                      id="tingvi-wheel-gold"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#F59E0B" />
                      <stop offset="52%" stopColor="#D97706" />
                      <stop offset="100%" stopColor="#B45309" />
                    </linearGradient>
                  </defs>
                  {prizes.map((prize, idx) => {
                    const centerAngle = idx * sliceAngle;
                    const startAngle = centerAngle - sliceAngle / 2;
                    const endAngle = centerAngle + sliceAngle / 2;
                    const pathD = buildSlicePath(
                      160,
                      160,
                      149,
                      startAngle,
                      endAngle
                    );
                    const visual = getSliceVisual(prize);
                    const iconPos = polarToCartesian(160, 160, 121, centerAngle);
                    const textPos = polarToCartesian(160, 160, 86, centerAngle);
                    const labelRotation =
                      centerAngle > 90 && centerAngle < 270
                        ? centerAngle + 180
                        : centerAngle;

                    return (
                      <g key={prize.id}>
                        <path
                          d={pathD}
                          fill={visual.fill}
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                        />
                        <g
                          transform={`translate(${iconPos.x}, ${iconPos.y}) rotate(${centerAngle}) translate(-8.5, -8.5) scale(0.71)`}
                        >
                          <WheelSliceVectorIcon
                            prize={prize}
                            color={visual.iconColor}
                          />
                        </g>
                        <text
                          x={textPos.x}
                          y={textPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={visual.isReal ? "9.5" : "9"}
                          fontWeight="800"
                          fill={visual.textColor}
                          transform={`rotate(${labelRotation} ${textPos.x} ${textPos.y})`}
                        >
                          {prize.short_label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Lớp viền vàng hổ phách nổi bật duy nhất cho ô Lì xì 20K */}
                  {prizes.map((prize, idx) => {
                    const visual = getSliceVisual(prize);
                    if (!visual.isReal) return null;
                    const centerAngle = idx * sliceAngle;
                    const startAngle = centerAngle - sliceAngle / 2;
                    const endAngle = centerAngle + sliceAngle / 2;
                    return (
                      <path
                        key={`gold-border-${prize.id}`}
                        d={buildSlicePath(
                          160,
                          160,
                          148,
                          startAngle + 0.6,
                          endAngle - 0.6
                        )}
                        fill="none"
                        stroke="#FDE68A"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                    );
                  })}

                  {Array.from({ length: 24 }, (_, index) => {
                    const light = polarToCartesian(160, 160, 155.5, index * 15);
                    return (
                      <circle
                        key={`light-${index}`}
                        cx={light.x}
                        cy={light.y}
                        r={index % 2 === 0 ? 2.3 : 1.5}
                        fill={index % 2 === 0 ? "#FDE68A" : "#FFFFFF"}
                        stroke="#059669"
                        strokeOpacity="0.45"
                        strokeWidth="0.8"
                      />
                    );
                  })}
                </svg>
              </div>
              <button
                type="button"
                onClick={() => void handleSpin()}
                disabled={!canSpin}
                aria-label={
                  state.spin_cost > 0
                    ? `Quay vòng quay (${state.spin_cost} Điểm Ting mỗi lượt)`
                    : "Quay vòng quay miễn phí"
                }
                className={cn(
                  "absolute left-1/2 top-1/2 z-10 flex size-[64px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-emerald-500/85 bg-white text-xs font-extrabold tracking-wider text-emerald-700 shadow-[0_4px_14px_rgba(15,23,42,0.16)] transition-all dark:border-emerald-400/80 dark:bg-slate-950 dark:text-emerald-300",
                  canSpin
                    ? "cursor-pointer hover:bg-emerald-50 active:scale-95 dark:hover:bg-slate-900"
                    : "cursor-not-allowed opacity-65"
                )}
              >
                QUAY
              </button>
            </div>
          </div>
        </div>

        {/* Nút CTA chính rõ ràng ngay dưới đĩa quay */}
        <div className="space-y-1.5 pt-0.5">
          <Button
            ref={spinButtonRef}
            type="button"
            size="lg"
            disabled={!canSpin}
            onClick={() => void handleSpin()}
            className={cn(
              "h-11 w-full rounded-xl text-sm font-bold transition-all",
              canSpin || spinning
                ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                : "border border-border/80 bg-muted text-muted-foreground shadow-none hover:bg-muted disabled:opacity-100"
            )}
          >
            {spinning ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Đang quay...</span>
              </>
            ) : !hasDailySpinsLeft ? (
              <span>Đã hết lượt hôm nay</span>
            ) : missingSpinPoints > 0 ? (
              <span className="tabular-nums">
                Cần thêm {missingSpinPoints} Điểm Ting
              </span>
            ) : (
              <span className="tabular-nums">
                {state.spin_cost > 0
                  ? `Quay ngay · ${state.spin_cost} Điểm Ting`
                  : "Quay ngay · Miễn phí"}
              </span>
            )}
          </Button>

          {hasDailySpinsLeft && missingSpinPoints > 0 && !spinning && (
            <p className="text-center text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Ghi chi tiêu hằng ngày để tích điểm
            </p>
          )}

          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            Cơ hội trúng Pro, Khiên giữ chuỗi &amp; Lì xì 20K · Làm mới mỗi tháng
          </p>
        </div>
      </div>

      {/* Quà thật đã trúng nhưng chưa điền thông tin nhận chuyển khoản */}
      {state.unclaimed_spins.length > 0 && (
        <div className="space-y-1.5">
          {state.unclaimed_spins.map((spin: UnclaimedWinSpinDTO) => (
            <div
              key={spin.id}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 dark:border-amber-400/30 dark:bg-amber-950/35"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Gift className="size-4" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">
                    Bạn trúng {spin.prize_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Chạm để gửi tài khoản nhận chuyển khoản
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() =>
                  setClaimTarget({
                    spinId: spin.id,
                    prizeName: spin.prize_name,
                    rewardType: spin.reward_type,
                    amount: spin.reward_value,
                  })
                }
                className="shrink-0 rounded-lg font-bold"
              >
                Nhận quà
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Lịch sử nhận Lì xì chuyển khoản (giữ data-tour-id cho Spotlight Tour) */}
      <div data-tour-id="reward-payout-history" className="space-y-2 pt-1">
        <p className="text-xs font-bold text-foreground">
          Đơn nhận Lì xì ({state.payout_requests.length})
        </p>
        {state.payout_requests.length === 0 ? (
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            <Landmark className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} />
            <span>
              Khi trúng hoặc đổi Lì xì 20.000đ, đơn nhận chuyển khoản và trạng
              thái duyệt sẽ hiển thị ngay tại đây.
            </span>
          </div>
        ) : (
          state.payout_requests.map((req: WheelPayoutRequestDTO) => {
            const isPending = req.status === "pending";
            const isDone = req.status === "completed";
            return (
              <div
                key={req.id}
                className={cn(
                  "space-y-1.5 rounded-xl border p-3",
                  isDone
                    ? "border-emerald-500/25 bg-emerald-500/6 dark:border-emerald-500/25 dark:bg-emerald-950/20"
                    : isPending
                      ? "border-amber-500/25 bg-amber-500/6 dark:border-amber-500/25 dark:bg-amber-950/20"
                      : "border-rose-500/25 bg-rose-500/6 dark:border-rose-500/25 dark:bg-rose-950/20"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-foreground">
                    {req.prize_name} ({formatVND(req.amount)})
                  </p>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                      isDone
                        ? "bg-emerald-600 text-white"
                        : isPending
                          ? "bg-amber-500/20 text-amber-800 dark:text-amber-200"
                          : "bg-rose-600 text-white"
                    )}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="size-3" />
                        Đã chuyển
                      </>
                    ) : isPending ? (
                      <>
                        <Clock className="size-3" />
                        Chờ duyệt
                      </>
                    ) : (
                      <>
                        <XCircle className="size-3" />
                        Chưa đạt
                      </>
                    )}
                  </span>
                </div>

                {isPending && (
                  <p className="text-[11px] text-muted-foreground">
                    {WHEEL_PAYOUT_SCHEDULE_TEXT}.
                  </p>
                )}

                {isDone && (
                  <div className="space-y-1">
                    {req.processed_at && (
                      <p className="text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
                        Hoàn tất lúc {formatShortTime(req.processed_at)}
                      </p>
                    )}
                    {req.admin_note && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-card px-2.5 py-1.5 text-xs">
                        <span className="truncate font-semibold text-foreground">
                          {req.admin_note}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyNote(req.admin_note!, req.id)
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 cursor-pointer dark:text-emerald-300"
                        >
                          {copiedId === req.id ? (
                            <Check className="size-3" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                          {copiedId === req.id ? "Đã chép" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {req.status === "rejected" && (
                  <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                    {req.admin_note || "Chưa đủ điều kiện trao thưởng."}
                    {req.points_refunded && " (Đã hoàn lại Điểm Ting)"}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      <PayoutClaimDialog
        open={Boolean(claimTarget)}
        onOpenChange={(open) => {
          if (!open) setClaimTarget(null);
        }}
        target={claimTarget}
        savedBank={state.saved_bank}
        onSubmitted={(created, msg) => {
          setWinBanner({ text: msg, tone: "win" });
          setState((prev) => ({
            ...prev,
            unclaimed_spins: prev.unclaimed_spins.filter(
              (s) => s.id !== created.spin_id
            ),
            payout_requests: [created, ...prev.payout_requests],
          }));
        }}
      />
    </div>
  );
}
