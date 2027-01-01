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
  type UnclaimedWinSpinDTO,
  type WheelPayoutRequestDTO,
  type WheelPrizeDTO,
  type WheelStateDTO,
} from "@/src/lib/lucky-wheel";
import type { ProTourKey } from "@/src/lib/pro-tour-steps";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { useProTour } from "@/components/tour/pro-tour-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PayoutClaimDialog,
  type PayoutClaimTarget,
} from "./payout-claim-dialog";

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
  onCloseShop?: () => void;
  onSwitchToDirect?: () => void;
}

export function LuckyWheel({
  onFeedback,
  onCloseShop,
  onSwitchToDirect,
}: LuckyWheelProps) {
  const { refreshProStatus } = usePro();
  const { startTour } = useProTour();
  const { syncRewardBalances, triggerMascotExcited } = useMascot();

  const [state, setState] = React.useState<WheelStateDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [spinning, setSpinning] = React.useState(false);
  const [rotationDeg, setRotationDeg] = React.useState(0);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [winBanner, setWinBanner] = React.useState<string | null>(null);
  const [winAction, setWinAction] = React.useState<
    | { kind: "tour"; tourKey: ProTourKey; label: string }
    | { kind: "points"; label: string }
    | null
  >(null);
  const spinButtonRef = React.useRef<HTMLButtonElement>(null);
  const [claimTarget, setClaimTarget] = React.useState<PayoutClaimTarget | null>(
    null
  );
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const spinTimerRef = React.useRef<number | null>(null);

  const loadWheel = React.useCallback(async () => {
    try {
      const res = await fetch("/api/rewards/wheel", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as WheelStateDTO;
      setState(json);
      syncRewardBalances({
        tingCoins: json.ting_coins,
        mascotXp: json.mascot_xp,
        mascotStage: json.mascot_stage,
      });
    } catch {
      // Giữ trạng thái hiện tại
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
    if (!state || spinning) return;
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
        `Cần ${state.spin_cost} Điểm Ting mỗi lượt (bạn còn thiếu ${state.spin_cost - state.ting_coins} điểm).`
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
      const totalSlices = Math.max(1, state.prizes.length);
      const nextRot = computeWheelStopRotation(
        rotationDeg,
        prizeIdx,
        totalSlices,
        5
      );

      setRotationDeg(nextRot);

      // Chờ đúng 3.85s để vòng quay dừng mượt hoàn toàn rồi mới nổ pháo giấy & hiển thị quà
      spinTimerRef.current = window.setTimeout(async () => {
        setSpinning(false);
        playPiggyComplete();
        triggerSparkleBurst();
        triggerMascotExcited();

        syncRewardBalances({
          tingCoins: Number(json.ting_coins),
          streakFreezes: Number(json.streak_freezes),
          mascotXp: Number(json.mascot_xp),
          mascotStage: Number(json.mascot_stage),
        });

        setWinBanner(json.message || `Chúc mừng trúng ${prize.name}!`);

        if (prize.reward_type === "pro_days") {
          setWinAction({
            kind: "tour",
            tourKey: "full_pro",
            label: "Dẫn đi khám phá Pro A–Z",
          });
          await refreshProStatus();
        } else if (prize.reward_type === "shield") {
          setWinAction({
            kind: "tour",
            tourKey: "streak_shield",
            label: "Xem cách dùng Khiên",
          });
        } else if (prize.reward_type === "points") {
          setWinAction({
            kind: "points",
            label: "Quay tiếp / Xem kho quà",
          });
        }

        if (json.requiresPayout && json.spinId) {
          setClaimTarget({
            spinId: String(json.spinId),
            prizeName: prize.name,
            rewardType: prize.reward_type,
            amount: Number(prize.reward_value ?? 0),
          });
        }

        window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
        void loadWheel();
      }, 3850);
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

  if (loading || !state) {
    return (
      <div className="space-y-3 py-2">
        <Skeleton className="mx-auto size-56 rounded-full" />
        <Skeleton className="h-11 w-full rounded-2xl" />
      </div>
    );
  }

  const prizes = state.prizes;
  const sliceAngle = prizes.length > 0 ? 360 / prizes.length : 60;
  const stockSummary = formatRealStockSummary(prizes);
  const canSpin =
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
        <Alert className="rounded-2xl border-2 border-emerald-300 bg-[#E8FBF3] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
          <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription className="space-y-2 text-xs font-black">
            <p>{winBanner}</p>
            {winAction && (
              <Button
                type="button"
                size="xs"
                onClick={() => {
                  if (winAction.kind === "tour") {
                    const targetTour = winAction.tourKey;
                    onCloseShop?.();
                    startTour(targetTour);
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

      {/* VÒNG QUAY 6 MÚI SVG SẮC NÉT + KIM CHỈ ĐỈNH + NÚT QUAY NGAY */}
      <div data-tour-id="reward-tab-wheel" className="space-y-3">
      <div className="relative mx-auto flex w-full max-w-[264px] flex-col items-center pt-2">
        {/* Kim chỉ ở đỉnh 12h */}
        <div
          aria-hidden="true"
          className="relative z-20 -mb-3.5 drop-shadow-[0_3px_4px_rgba(0,0,0,0.22)]"
        >
          <svg width="30" height="32" viewBox="0 0 30 32" fill="none">
            <path
              d="M15 30L3.5 9.5C1.5 5.8 4.2 1.5 8.4 1.5H21.6C25.8 1.5 28.5 5.8 26.5 9.5L15 30Z"
              fill="#F43F5E"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <circle cx="15" cy="10" r="3.5" fill="#FEF08A" />
          </svg>
        </div>

        {/* Vòng ngoài trang trí + đĩa quay SVG */}
        <div className="relative rounded-full border-4 border-amber-400 bg-amber-100 p-1.5 shadow-[0_8px_20px_rgba(245,158,11,0.24)] dark:border-amber-600 dark:bg-amber-950/60">
          <div
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              transition: spinning
                ? "transform 3.8s cubic-bezier(0.12, 0.85, 0.22, 1)"
                : "none",
            }}
            className="size-[244px] will-change-transform"
          >
            <svg
              viewBox="0 0 240 240"
              className="size-full overflow-visible select-none"
              role="img"
              aria-label="Vòng quay may mắn TingVí"
            >
              {prizes.map((p, idx) => {
                const centerAngle = idx * sliceAngle;
                const startAngle = centerAngle - sliceAngle / 2;
                const endAngle = centerAngle + sliceAngle / 2;
                const pathD = buildSlicePath(120, 120, 114, startAngle, endAngle);
                const emojiPos = polarToCartesian(120, 120, 78, centerAngle);
                const textPos = polarToCartesian(120, 120, 50, centerAngle);
                return (
                  <g key={p.id}>
                    <path
                      d={pathD}
                      fill={p.color}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <text
                      x={emojiPos.x}
                      y={emojiPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="20"
                      transform={`rotate(${centerAngle} ${emojiPos.x} ${emojiPos.y})`}
                    >
                      {p.emoji}
                    </text>
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#FFFFFF"
                      transform={`rotate(${centerAngle} ${textPos.x} ${textPos.y})`}
                    >
                      {p.short_label}
                    </text>
                  </g>
                );
              })}
              {/* Tâm vòng quay */}
              <circle
                cx="120"
                cy="120"
                r="22"
                fill="#FFFDF9"
                stroke="#F59E0B"
                strokeWidth="4"
              />
              <text
                x="120"
                y="124"
                textAnchor="middle"
                fontSize="11"
                fontWeight="900"
                fill="#0F172A"
              >
                TING
              </text>
            </svg>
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
          ) : state.remaining_spins_today <= 0 ? (
            <span>Hết lượt hôm nay ({state.max_daily_spins}/{state.max_daily_spins})</span>
          ) : state.ting_coins < state.spin_cost ? (
            <span>Thiếu {state.spin_cost - state.ting_coins} Điểm Ting</span>
          ) : (
            <>
              <Sparkles className="size-4.5" />
              <span>Quay ngay · {state.spin_cost} điểm</span>
            </>
          )}
        </Button>
        <p className="text-center text-[11px] font-bold text-muted-foreground">
          Mỗi lượt +15 XP cho Bé Ví · Ghi chi tiêu đều để mở khóa quà thật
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
            🎁 Khi trúng Cà phê 20k hoặc Thẻ cào 10k, đơn gửi nhận thưởng và trạng thái Admin duyệt sẽ hiển thị ngay tại đây.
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
                    Admin đang kiểm tra và sẽ chuyển khoản / nạp thẻ sớm cho bạn.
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
          setWinBanner(msg);
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  unclaimed_spins: prev.unclaimed_spins.filter(
                    (s) => s.id !== created.spin_id
                  ),
                  payout_requests: [created, ...prev.payout_requests],
                }
              : prev
          );
          // Tự động dẫn đường 2 bước theo dõi đơn & Chuông thông báo ngay sau khi gửi thành công
          window.setTimeout(() => {
            startTour("payout_tracking");
          }, 260);
        }}
      />
    </div>
  );
}
