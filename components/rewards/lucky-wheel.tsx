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
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  computeWheelStopRotation,
  formatRealStockSummary,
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
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  PayoutClaimDialog,
  type PayoutClaimTarget,
} from "./payout-claim-dialog";
import { TingCoinIcon, TingPointBadge } from "./ting-coin-badge";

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
  isMiss: boolean;
  isReal: boolean;
} {
  const prizeType = prize.prize_type ?? prize.reward_type;
  if (isMissPrizeType(prizeType)) {
    return {
      fill: prize.code === "miss_2" ? "#CBD5E1" : "#E2E8F0",
      textColor: "#475569",
      isMiss: true,
      isReal: false,
    };
  }
  if (isRealPrizeType(prizeType)) {
    return {
      fill: "url(#tingvi-wheel-gold)",
      textColor: "#FFFFFF",
      isMiss: false,
      isReal: true,
    };
  }
  if (prizeType === "pro_days") {
    return {
      fill: prize.code === "pro_30d" ? "#4C1D95" : "#6D28D9",
      textColor: "#FFFFFF",
      isMiss: false,
      isReal: false,
    };
  }
  if (prizeType === "shield") {
    return {
      fill: "#0284C7",
      textColor: "#FFFFFF",
      isMiss: false,
      isReal: false,
    };
  }
  return {
    fill: prize.code === "points_30" ? "#0D9488" : "#10B981",
    textColor: "#FFFFFF",
    isMiss: false,
    isReal: false,
  };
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
  const [spinning, setSpinning] = React.useState(false);
  const [rotationDeg, setRotationDeg] = React.useState(0);
  const [localError, setLocalError] = React.useState<string | null>(null);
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

  const loadWheel = React.useCallback(async () => {
    try {
      const res = await fetch("/api/rewards/wheel", { cache: "no-store" });
      if (!res.ok) {
        setServerWheelReady(false);
        setLocalError("Chưa tải được danh sách quà. Bạn thử lại sau nhé.");
        return;
      }
      const json = (await res.json()) as Partial<WheelStateDTO>;
      const nextState: WheelStateDTO = {
        ...EMPTY_WHEEL_STATE,
        ...json,
        prizes: Array.isArray(json.prizes) ? json.prizes : [],
        unclaimed_spins: Array.isArray(json.unclaimed_spins)
          ? json.unclaimed_spins
          : [],
        payout_requests: Array.isArray(json.payout_requests)
          ? json.payout_requests
          : [],
        saved_bank: json.saved_bank ?? EMPTY_WHEEL_STATE.saved_bank,
      };
      setState(nextState);
      setServerWheelReady(nextState.prizes.length > 0);
      setLocalError(
        nextState.prizes.length
          ? null
          : "Danh sách quà đang trống nên hiện chưa thể quay."
      );
      syncRewardBalances({
        tingCoins: nextState.ting_coins,
        mascotXp: nextState.mascot_xp,
        mascotStage: nextState.mascot_stage,
      });
    } catch {
      setServerWheelReady(false);
      setLocalError("Chưa tải được danh sách quà. Bạn thử lại sau nhé.");
    } finally {
      setLoading(false);
    }
  }, [syncRewardBalances]);

  React.useEffect(() => {
    void loadWheel();
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, [loadWheel]);

  async function handleSpin() {
    if (!serverWheelReady || spinning) return;
    setLocalError(null);
    setWinBanner(null);
    setWinAction(null);
    onFeedback?.(null);

    if (state.remaining_spins_today <= 0) {
      setLocalError(
        `Hôm nay bạn đã quay hết ${state.max_daily_spins} lượt. Quay lại ngày mai nhé!`
      );
      return;
    }

    if (state.ting_coins < state.spin_cost) {
      setLocalError(
        "Bạn chưa đủ Điểm Ting để quay. Xem số xu cần thêm ở nút bên dưới."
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
        setLocalError(json.error || "Chưa thể quay lúc này.");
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
            text: json.message || `Chúc mừng trúng ${prize.name}!`,
            tone: "win",
          });

          if (prizeType === "pro_days") {
            setWinAction({
              kind: "direct",
              label: "Xem mục Đổi quà",
            });
            await refreshProStatus();
          } else if (prizeType === "shield") {
            setWinAction({
              kind: "direct",
              label: "Xem mục Đổi quà",
            });
          } else if (prizeType === "points") {
            setWinAction({
              kind: "points",
              label: "Quay tiếp / Xem kho quà",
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
        void loadWheel();
      }, 4050);
    } catch {
      setSpinning(false);
      setLocalError("Lỗi kết nối máy chủ. Bạn thử lại nhé!");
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
  const stockSummary = formatRealStockSummary(state.prizes);
  const canSpin =
    serverWheelReady &&
    !spinning &&
    state.remaining_spins_today > 0 &&
    state.ting_coins >= state.spin_cost;

  return (
    <div className="space-y-3.5">
      {/* Dải số suất quà thật còn lại tháng này */}
      {stockSummary && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-[#FEF3C7]/85 via-[#FFE4EC]/55 to-[#E8FBF3]/75 px-3 py-2 text-[11px] font-black text-amber-950 dark:border-amber-800/80 dark:from-amber-950/45 dark:via-rose-950/35 dark:to-emerald-950/35 dark:text-amber-100">
          <span className="truncate">🎁 {stockSummary}</span>
          <span className="shrink-0 rounded-full bg-card/85 px-2 py-0.5 text-[10px] font-black text-foreground tabular-nums">
            {state.remaining_spins_today}/{state.max_daily_spins} lượt
          </span>
        </div>
      )}

      {localError && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {localError}
          </AlertDescription>
        </Alert>
      )}

      {winBanner && (
        <Alert
          className={cn(
            "rounded-2xl border-2",
            winBanner.tone === "miss"
              ? "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
              : "border-emerald-300 bg-[#E8FBF3] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
          )}
        >
          <Sparkles
            className={cn(
              "size-4",
              winBanner.tone === "miss"
                ? "text-slate-500 dark:text-slate-400"
                : "text-emerald-600 dark:text-emerald-400"
            )}
          />
          <AlertDescription className="space-y-2 text-xs font-black">
            <p>{winBanner.text}</p>
            {winAction && (
              <Button
                type="button"
                size="xs"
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
                className="font-black"
              >
                <span>{winAction.label}</span>
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Đĩa Vòng quay 8 ô cân đối (290×290px): 2 ô miss xám dịu + điểm & khiên xanh + Pro tím đậm + Lì xì 20K vàng ánh kim */}
      <div className="space-y-3">
        <div className="relative mx-auto flex w-full flex-col items-center pt-1.5">
          <div
            aria-hidden="true"
            className="relative z-20 -mb-3.5 drop-shadow-[0_3px_4px_rgba(0,0,0,0.22)]"
          >
            <svg width="30" height="32" viewBox="0 0 30 32" fill="none">
              <path
                d="M15 30L3.5 9.5C1.5 5.8 4.2 1.5 8.4 1.5H21.6C25.8 1.5 28.5 5.8 26.5 9.5L15 30Z"
                fill="#D97706"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <circle cx="15" cy="10" r="3.5" fill="#FEF08A" />
            </svg>
          </div>

          <div className="relative rounded-full border-4 border-amber-400/90 bg-gradient-to-b from-amber-50 to-slate-100 p-2 shadow-[0_8px_22px_rgba(217,119,6,0.18)] dark:border-amber-500/75 dark:from-slate-900 dark:to-amber-950/40">
            <div className="relative">
              <div
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transition: spinning
                    ? "transform 4s cubic-bezier(0.12, 0.85, 0.22, 1)"
                    : "none",
                }}
                className="h-[290px] w-[290px] will-change-transform"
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
                    const emojiPos = polarToCartesian(160, 160, 121, centerAngle);
                    const textPos = polarToCartesian(160, 160, 88, centerAngle);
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
                          strokeWidth="2"
                        />
                        <text
                          x={emojiPos.x}
                          y={emojiPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={visual.isMiss ? "17" : "18"}
                        >
                          {prize.emoji}
                        </text>
                        <text
                          x={textPos.x}
                          y={textPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={visual.isReal ? "9.5" : "9"}
                          fontWeight="900"
                          fill={visual.textColor}
                          transform={`rotate(${labelRotation} ${textPos.x} ${textPos.y})`}
                        >
                          {prize.short_label}
                        </text>
                      </g>
                    );
                  })}
                  {/* Lớp viền vàng ánh kim vẽ đè sau cùng để ô Lì xì 20K nổi bật sắc nét */}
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
                        stroke="#FDE047"
                        strokeWidth="3.5"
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
                        r={index % 2 === 0 ? 2.8 : 1.9}
                        fill={index % 2 === 0 ? "#FEF08A" : "#FFFFFF"}
                        stroke="#F59E0B"
                        strokeWidth="1"
                      />
                    );
                  })}
                </svg>
              </div>
              <button
                type="button"
                onClick={() => void handleSpin()}
                disabled={!canSpin}
                aria-label="Quay vòng quay may mắn"
                className="absolute left-1/2 top-1/2 z-10 flex size-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-amber-400 bg-white text-sm font-black text-slate-900 shadow-lg transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-90 cursor-pointer dark:bg-slate-950 dark:text-white"
              >
                QUAY
              </button>
            </div>
          </div>
        </div>

      {/* Nút Quay nổi 3D */}
      <div className="space-y-1.5">
        <Button
          ref={spinButtonRef}
          type="button"
          size="lg"
          disabled={!canSpin}
          onClick={() => void handleSpin()}
          className="w-full text-sm sm:text-base"
        >
          {spinning ? (
            <>
              <Loader2 className="size-4.5 animate-spin" />
              <span>Đang quay...</span>
            </>
          ) : !serverWheelReady ? (
            <span>{loading ? "Đang tải quà..." : "Tạm chưa quay được"}</span>
          ) : state.remaining_spins_today <= 0 ? (
            <span>Hết lượt hôm nay ({state.max_daily_spins}/{state.max_daily_spins})</span>
          ) : state.ting_coins < state.spin_cost ? (
            <span className="inline-flex items-center gap-1.5">
              Thiếu
              <TingPointBadge
                points={state.spin_cost - state.ting_coins}
                size="sm"
              />
              <span className="text-muted-foreground">/</span>
              <TingPointBadge points={state.spin_cost} size="sm" />
            </span>
          ) : (
            <>
              <Sparkles className="size-4.5" />
              <span>Quay ngay ·</span>
              <TingCoinIcon size={18} />
              <span>{state.spin_cost}</span>
            </>
          )}
        </Button>
        <p className="text-center text-[11px] font-bold text-muted-foreground leading-relaxed">
          {WHEEL_PAYOUT_SCHEDULE_TEXT}.
        </p>
      </div>
      </div>

      {/* Quà thật đã trúng nhưng chưa điền thông tin nhận thưởng */}
      {state.unclaimed_spins.length > 0 && (
        <div className="space-y-1.5">
          {state.unclaimed_spins.map((spin: UnclaimedWinSpinDTO) => (
            <div
              key={spin.id}
              className="flex items-center justify-between gap-2 rounded-2xl border-2 border-rose-300 bg-[#FFE4EC]/80 p-3 dark:border-rose-800 dark:bg-rose-950/45"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-black text-rose-900 dark:text-rose-100">
                  🎉 Bạn trúng {spin.prize_name}!
                </p>
                <p className="text-[11px] font-bold text-rose-700/90 dark:text-rose-300">
                  Chạm để nhập thông tin nhận thưởng ngay
                </p>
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
              >
                <Gift className="size-3.5" />
                Nhận quà
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Trạng thái các yêu cầu nhận thưởng thật của user (luôn hiện khối neo cho Spotlight Tour) */}
      <div data-tour-id="reward-payout-history" className="space-y-2 pt-1">
        <p className="text-xs font-black text-foreground">
          Quà thật của bạn ({state.payout_requests.length})
        </p>
        {state.payout_requests.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border bg-muted/25 px-3 py-2.5 text-[11px] font-bold text-muted-foreground">
            🎁 Khi trúng hoặc đổi Lì xì 20.000đ, đơn nhận chuyển khoản và trạng thái duyệt sẽ hiển thị ngay tại đây.
          </div>
        ) : (
          state.payout_requests.map((req: WheelPayoutRequestDTO) => {
            const isPending = req.status === "pending";
            const isDone = req.status === "completed";
            return (
              <div
                key={req.id}
                className={cn(
                  "rounded-2xl border-2 p-3 space-y-1.5",
                  isDone
                    ? "border-emerald-200 bg-[#E8FBF3]/55 dark:border-emerald-900/70 dark:bg-emerald-950/25"
                    : isPending
                      ? "border-amber-200 bg-[#FEF3C7]/45 dark:border-amber-900/70 dark:bg-amber-950/20"
                      : "border-rose-200 bg-[#FFE4EC]/50 dark:border-rose-900/70 dark:bg-rose-950/25"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-black text-foreground">
                    {req.prize_name} ({formatVND(req.amount)})
                  </p>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black",
                      isDone
                        ? "bg-emerald-500 text-white"
                        : isPending
                          ? "bg-amber-400 text-amber-950"
                          : "bg-rose-500 text-white"
                    )}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="size-3" />
                        Đã trao thưởng
                      </>
                    ) : isPending ? (
                      <>
                        <Clock className="size-3" />
                        Đang chờ phê duyệt
                      </>
                    ) : (
                      <>
                        <XCircle className="size-3" />
                        Chưa đủ điều kiện
                      </>
                    )}
                  </span>
                </div>

                {isPending && (
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    {WHEEL_PAYOUT_SCHEDULE_TEXT}.
                  </p>
                )}

                {isDone && (
                  <div className="space-y-1">
                    {req.processed_at && (
                      <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Hoàn tất lúc {formatShortTime(req.processed_at)}
                      </p>
                    )}
                    {req.admin_note && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-card px-2.5 py-1.5 text-xs dark:border-emerald-800">
                        <span className="truncate font-extrabold text-foreground">
                          {req.admin_note}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyNote(req.admin_note!, req.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 cursor-pointer dark:bg-emerald-950 dark:text-emerald-200"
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
                  <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    {req.admin_note || "Chưa đủ điều kiện trao thưởng."}
                    {req.points_refunded && " (Đã hoàn lại +50 Điểm Ting)"}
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
