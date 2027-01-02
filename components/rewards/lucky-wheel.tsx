"use client";

import * as React from "react";
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Gift,
  Landmark,
  Loader2,
  Shield,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  CANONICAL_WHEEL_SLICES,
  computeWheelTargetRotation,
  type RewardPayoutRecord,
  type RewardStoreStateDTO,
  type SpinApiSuccessDTO,
  type UnclaimedPayoutItem,
  type WheelSliceItem,
} from "@/src/lib/reward-store";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PayoutClaimTarget } from "./payout-claim-dialog";
import { TingCoinIcon } from "./ting-coin-badge";

const SPIN_DURATION_MS = 4200;
const SPIN_RESULT_DELAY_MS = 4300;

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

function getSliceTheme(slice: WheelSliceItem): {
  fill: string;
  textColor: string;
  iconColor: string;
  isCash: boolean;
} {
  if (slice.prize_type === "miss") {
    return {
      fill: slice.code === "miss_2" ? "#F1F5F9" : "#FFFDF7",
      textColor: "#334155",
      iconColor: "#64748B",
      isCash: false,
    };
  }
  if (slice.prize_type === "cash_bank" || slice.prize_type === "phone_card") {
    return {
      fill: "url(#tingvi-rebuild-gold)",
      textColor: "#78350F",
      iconColor: "#92400E",
      isCash: true,
    };
  }
  if (slice.prize_type === "pro_days") {
    return {
      fill: slice.code === "pro_30d" ? "#7C3AED" : "#8B5CF6",
      textColor: "#FFFFFF",
      iconColor: "#EDE9FE",
      isCash: false,
    };
  }
  if (slice.prize_type === "shield") {
    return {
      fill: "#1CB0F6",
      textColor: "#FFFFFF",
      iconColor: "#E0F2FE",
      isCash: false,
    };
  }
  return {
    fill: slice.code === "points_30" ? "#059669" : "#10B981",
    textColor: "#FFFFFF",
    iconColor: "#ECFDF5",
    isCash: false,
  };
}

function SliceIcon({
  slice,
  color,
}: {
  slice: WheelSliceItem;
  color: string;
}) {
  const stroke = {
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (slice.prize_type === "miss") {
    if (slice.code === "miss_2") {
      return (
        <g {...stroke}>
          <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z" />
          <path d="M19 16v3M17.5 17.5h3" />
        </g>
      );
    }
    return (
      <g {...stroke}>
        <circle cx="9.2" cy="9.2" r="3" />
        <circle cx="14.8" cy="9.2" r="3" />
        <circle cx="9.2" cy="14.8" r="3" />
        <circle cx="14.8" cy="14.8" r="3" />
        <path d="M12 17.5v3.5" />
      </g>
    );
  }

  if (slice.prize_type === "cash_bank" || slice.prize_type === "phone_card") {
    return (
      <g {...stroke}>
        <rect width="20" height="12" x="2" y="6" rx="2" />
        <circle cx="12" cy="12" r="2.2" />
        <path d="M6 12h.01M18 12h.01" />
      </g>
    );
  }

  if (slice.prize_type === "pro_days") {
    if (slice.code === "pro_30d") {
      return (
        <g {...stroke}>
          <path d="M11.56 3.27a.5.5 0 0 1 .88 0L15.39 8.87a1 1 0 0 0 1.52.29L21.18 5.5a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52l4.27 3.66a1 1 0 0 0 1.52-.29z" />
          <path d="M5 20.5h14" />
        </g>
      );
    }
    return (
      <g {...stroke}>
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </g>
    );
  }

  if (slice.prize_type === "shield") {
    return (
      <g {...stroke}>
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.68 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      </g>
    );
  }

  if (slice.code === "points_30") {
    return (
      <g {...stroke}>
        <path d="M6 3h12l4 6-10 12L2 9z" />
        <path d="M2 9h20" />
        <path d="M12 21 8.5 9 11 3" />
        <path d="M12 21 15.5 9 13 3" />
      </g>
    );
  }

  return (
    <g {...stroke}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9 9.5h6" />
      <path d="M12 9.5v6" />
    </g>
  );
}

function formatTimeVn(iso: string | null): string {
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
  store: RewardStoreStateDTO;
  onSpinCommitted: (result: SpinApiSuccessDTO) => Promise<void> | void;
  onOpenPayoutClaim: (target: PayoutClaimTarget) => void;
}

export function LuckyWheel({
  store,
  onSpinCommitted,
  onOpenPayoutClaim,
}: LuckyWheelProps) {
  const [angleDeg, setAngleDeg] = React.useState(0);
  const [spinning, setSpinning] = React.useState(false);
  const [spinError, setSpinError] = React.useState<string | null>(null);
  const [resultModal, setResultModal] = React.useState<SpinApiSuccessDTO | null>(
    null
  );
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const timerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const slices = React.useMemo(
    () =>
      store.prizes.length === 8
        ? store.prizes
        : ([...CANONICAL_WHEEL_SLICES] as WheelSliceItem[]),
    [store.prizes]
  );

  const sliceAngle = 360 / slices.length;
  const hasSpinsLeft = store.remaining_spins_today > 0;
  const missingPoints = Math.max(0, store.spin_cost_points - store.ting_coins);
  const canSpin = !spinning && hasSpinsLeft && missingPoints === 0;

  const spinCostText =
    store.spin_cost_points > 0
      ? `${store.spin_cost_points} Điểm Ting / lượt`
      : "Miễn phí";

  async function handleSpin() {
    if (!canSpin) return;
    setSpinError(null);
    setResultModal(null);
    setSpinning(true);
    playCoinTing();

    try {
      const res = await fetch("/api/rewards/spin", { method: "POST" });
      const json = (await res.json().catch(() => null)) as
        | SpinApiSuccessDTO
        | { ok: false; code?: string; error?: string }
        | null;

      if (!res.ok || !json || !json.ok) {
        setSpinning(false);
        const errText =
          (json && "error" in json && json.error) ||
          "Chưa thể quay thưởng lúc này, bạn thử lại nhé.";
        setSpinError(errText);
        return;
      }

      const targetIndex = Math.max(
        0,
        slices.findIndex((s) => s.code === json.prize_code)
      );
      const nextAngle = computeWheelTargetRotation(
        angleDeg,
        targetIndex,
        slices.length,
        5
      );
      setAngleDeg(nextAngle);

      timerRef.current = window.setTimeout(async () => {
        setSpinning(false);
        await onSpinCommitted(json);

        if (!json.is_miss) {
          playPiggyComplete();
          triggerSparkleBurst();
        }
        setResultModal(json);
      }, SPIN_RESULT_DELAY_MS);
    } catch {
      setSpinning(false);
      setSpinError(
        "Không có kết nối mạng. Kiểm tra lại Wi-Fi/4G rồi thử lại nhé."
      );
    }
  }

  async function handleCopyNote(note: string, id: string) {
    try {
      await navigator.clipboard.writeText(note);
    } catch {
      const el = document.createElement("textarea");
      el.value = note;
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
    }, 1800);
  }

  return (
    <div className="space-y-3">
      {/* Thanh trạng thái 1 dòng: Trái = giá quay, Phải = lượt còn lại hôm nay */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-slate-100/80 px-3.5 py-2 text-xs dark:bg-slate-800/70">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground tabular-nums">
          <TingCoinIcon size={15} />
          <span>{spinCostText}</span>
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            hasSpinsLeft
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-muted-foreground"
          )}
        >
          {hasSpinsLeft
            ? `Còn ${store.remaining_spins_today}/${store.daily_spin_limit} lượt hôm nay`
            : "Hết lượt hôm nay · Quay lại ngày mai"}
        </span>
      </div>

      {/* Lỗi quay gọn — tự ẩn ngay khi bấm thử lại */}
      {spinError && (
        <Alert variant="destructive" className="rounded-xl border py-2.5">
          <AlertCircle className="size-4" strokeWidth={1.9} />
          <AlertDescription className="text-xs font-semibold leading-snug">
            {spinError}
          </AlertDescription>
        </Alert>
      )}

      {/* Đĩa Vòng quay SVG 8 ô sắc nét */}
      <div className="space-y-3">
        <div className="relative mx-auto flex w-full flex-col items-center pt-0.5">
          {/* Kim chỉ đỏ/cam nổi bật ở đỉnh 12 giờ */}
          <div
            aria-hidden="true"
            className="relative z-20 -mb-3.5 drop-shadow-[0_3px_6px_rgba(220,38,38,0.35)]"
          >
            <svg width="30" height="32" viewBox="0 0 30 32" fill="none">
              <path
                d="M15 30L3.5 9.5C1.5 5.8 4.2 1.5 8.4 1.5H21.6C25.8 1.5 28.5 5.8 26.5 9.5L15 30Z"
                fill="#FF4B4B"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <circle cx="15" cy="10" r="3.4" fill="#FFC800" />
            </svg>
          </div>

          {/* Vành ngoài nổi dày kiểu vòng quay trò chơi Tactile 3D */}
          <div className="relative rounded-full border-4 border-[#047857] border-b-[6px] bg-gradient-to-b from-white to-slate-200 p-2 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.28)] dark:border-[#10B981]/60 dark:from-[#243640] dark:to-[#131F24]">
            <div className="relative">
              <div
                style={{
                  transform: `rotate(${angleDeg}deg)`,
                  transition: spinning
                    ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.15, 0.85, 0.25, 1)`
                    : "none",
                }}
                className="size-[268px] sm:size-[284px] will-change-transform"
              >
                <svg
                  viewBox="0 0 320 320"
                  className="size-full select-none"
                  role="img"
                  aria-label="Vòng quay Điểm Ting 8 ô"
                >
                  <defs>
                    <linearGradient
                      id="tingvi-rebuild-gold"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#FFE066" />
                      <stop offset="52%" stopColor="#FFC800" />
                      <stop offset="100%" stopColor="#F59E0B" />
                    </linearGradient>
                  </defs>

                  {slices.map((slice, idx) => {
                    const centerDeg = idx * sliceAngle;
                    const startDeg = centerDeg - sliceAngle / 2;
                    const endDeg = centerDeg + sliceAngle / 2;
                    const pathD = buildSlicePath(160, 160, 149, startDeg, endDeg);
                    const theme = getSliceTheme(slice);
                    const iconPos = polarToCartesian(160, 160, 121, centerDeg);
                    const textPos = polarToCartesian(160, 160, 86, centerDeg);
                    const labelRot =
                      centerDeg > 90 && centerDeg < 270
                        ? centerDeg + 180
                        : centerDeg;

                    return (
                      <g key={slice.code}>
                        <path
                          d={pathD}
                          fill={theme.fill}
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                        />
                        <g
                          transform={`translate(${iconPos.x}, ${iconPos.y}) rotate(${centerDeg}) translate(-8.5, -8.5) scale(0.71)`}
                        >
                          <SliceIcon slice={slice} color={theme.iconColor} />
                        </g>
                        <text
                          x={textPos.x}
                          y={textPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={theme.isCash ? "9.5" : "9"}
                          fontWeight="800"
                          fill={theme.textColor}
                          transform={`rotate(${labelRot} ${textPos.x} ${textPos.y})`}
                        >
                          {slice.short_label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Viền vàng hổ phách nổi bật duy nhất trên ô Lì xì 20K */}
                  {slices.map((slice, idx) => {
                    const theme = getSliceTheme(slice);
                    if (!theme.isCash) return null;
                    const centerDeg = idx * sliceAngle;
                    const startDeg = centerDeg - sliceAngle / 2;
                    const endDeg = centerDeg + sliceAngle / 2;
                    return (
                      <path
                        key={`gold-ring-${slice.code}`}
                        d={buildSlicePath(
                          160,
                          160,
                          148,
                          startDeg + 0.6,
                          endDeg - 0.6
                        )}
                        fill="none"
                        stroke="#FDE68A"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                    );
                  })}

                  {Array.from({ length: 24 }, (_, idx) => {
                    const dot = polarToCartesian(160, 160, 155.5, idx * 15);
                    return (
                      <circle
                        key={`rim-dot-${idx}`}
                        cx={dot.x}
                        cy={dot.y}
                        r={idx % 2 === 0 ? 2.3 : 1.5}
                        fill={idx % 2 === 0 ? "#FDE68A" : "#FFFFFF"}
                        stroke="#059669"
                        strokeOpacity="0.45"
                        strokeWidth="0.8"
                      />
                    );
                  })}
                </svg>
              </div>

              {/* Trục giữa QUAY nổi 3D */}
              <button
                type="button"
                onClick={() => void handleSpin()}
                disabled={!canSpin}
                aria-label={
                  store.spin_cost_points > 0
                    ? `Quay ngay (${store.spin_cost_points} Điểm Ting)`
                    : "Quay ngay miễn phí"
                }
                className={cn(
                  "absolute left-1/2 top-1/2 z-10 flex size-[66px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#047857] border-b-[5px] bg-white text-xs font-black tracking-wider text-[#047857] shadow-md transition-all dark:border-[#10B981] dark:bg-[#1C2B33] dark:text-emerald-300",
                  canSpin
                    ? "cursor-pointer hover:bg-emerald-50 active:translate-y-[calc(-50%+2px)] active:border-b-[3px] dark:hover:bg-[#243640]"
                    : "cursor-not-allowed opacity-65"
                )}
              >
                QUAY
              </button>
            </div>
          </div>
        </div>

        {/* Nút CTA chính Tactile 3D vàng nắng cực đã tay */}
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={!canSpin}
            onClick={() => void handleSpin()}
            className={cn(
              "inline-flex h-12 w-full items-center justify-center gap-2 px-4 text-sm font-black tabular-nums",
              canSpin || spinning
                ? "tactile-btn border-[#D99B00] bg-[#FFC800] text-amber-950 hover:brightness-105 cursor-pointer disabled:opacity-80"
                : "rounded-2xl border-2 border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed dark:border-[#2A3E48] dark:bg-[#22333D] dark:text-slate-500"
            )}
          >
            {spinning ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Đang quay...</span>
              </>
            ) : !hasSpinsLeft ? (
              <span>Đã hết lượt hôm nay</span>
            ) : missingPoints > 0 ? (
              <span className="tabular-nums">
                Cần thêm {missingPoints} Điểm Ting
              </span>
            ) : (
              <span className="tabular-nums">
                {store.spin_cost_points > 0
                  ? `Quay ngay · ${store.spin_cost_points} Điểm Ting`
                  : "Quay ngay · Miễn phí"}
              </span>
            )}
          </button>

          {hasSpinsLeft && missingPoints > 0 && !spinning && (
            <p className="text-center text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Ghi chi tiêu hằng ngày để tích điểm
            </p>
          )}

          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            Cơ hội trúng Pro, Khiên giữ chuỗi &amp; Lì xì 20K · Làm mới mỗi
            tháng
          </p>
        </div>
      </div>

      {/* Lì xì 20K đã trúng / đổi nhưng chưa gửi thông tin ngân hàng */}
      {store.unclaimed_payouts.length > 0 && (
        <div className="space-y-1.5">
          {store.unclaimed_payouts.map((item: UnclaimedPayoutItem) => (
            <div
              key={`${item.source}-${item.id}`}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 dark:border-amber-400/30 dark:bg-amber-950/35"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Gift className="size-4" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">
                    Chờ nhận {item.prize_label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Nhập tài khoản để nhận chuyển khoản VietQR
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() =>
                  onOpenPayoutClaim({
                    source: item.source,
                    id: item.id,
                    prizeLabel: item.prize_label,
                    amountVnd: item.amount_vnd,
                  })
                }
                className="shrink-0 rounded-lg bg-emerald-600 font-bold text-white hover:bg-emerald-700"
              >
                Nhận VietQR
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Lịch sử đơn nhận Lì xì */}
      <div data-tour-id="reward-payout-history" className="space-y-2 pt-1">
        <p className="text-xs font-bold text-foreground">
          Đơn nhận Lì xì ({store.payout_requests.length})
        </p>
        {store.payout_requests.length === 0 ? (
          <div className="flex items-start gap-2 rounded-xl bg-slate-100/75 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground dark:bg-slate-800/60">
            <Landmark className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} />
            <span>
              Khi trúng hoặc đổi Lì xì 20.000đ, trạng thái chuyển khoản VietQR
              sẽ hiển thị tại đây.
            </span>
          </div>
        ) : (
          store.payout_requests.map((req: RewardPayoutRecord) => {
            const isDone = req.status === "completed";
            const isPending = req.status === "pending";
            return (
              <div
                key={req.id}
                className={cn(
                  "space-y-1.5 rounded-xl border p-3",
                  isDone
                    ? "border-emerald-500/25 bg-emerald-500/6 dark:bg-emerald-950/20"
                    : isPending
                      ? "border-amber-500/25 bg-amber-500/6 dark:bg-amber-950/20"
                      : "border-rose-500/25 bg-rose-500/6 dark:bg-rose-950/20"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-foreground">
                    {req.prize_label} ({formatVND(req.amount_vnd)})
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
                    Chuyển khoản định kỳ 20h Chủ Nhật hằng tuần.
                  </p>
                )}

                {isDone && (
                  <div className="space-y-1">
                    {req.processed_at && (
                      <p className="text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
                        Hoàn tất lúc {formatTimeVn(req.processed_at)}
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
                    {req.admin_note || "Yêu cầu chưa đủ điều kiện trao thưởng."}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal chúc mừng / kết quả sau khi kim dừng chính giữa ô trúng */}
      <Dialog
        open={Boolean(resultModal)}
        onOpenChange={(open) => {
          if (!open) setResultModal(null);
        }}
      >
        <DialogContent className="rounded-3xl p-5 sm:max-w-xs">
          {resultModal && (
            <div className="space-y-4 text-center">
              <div
                className={cn(
                  "mx-auto flex size-16 items-center justify-center rounded-2xl border-2 border-b-4",
                  resultModal.is_miss
                    ? "border-slate-200 bg-slate-100 dark:border-[#2A3E48] dark:bg-[#243640]"
                    : resultModal.requires_payout
                      ? "border-[#D99B00] bg-[#FFC800]"
                      : resultModal.prize_type === "pro_days"
                        ? "border-[#6D28D9] bg-[#8B5CF6]"
                        : resultModal.prize_type === "shield"
                          ? "border-[#0284C7] bg-[#1CB0F6]"
                          : "border-[#047857] bg-[#10B981]"
                )}
              >
                {resultModal.is_miss ? (
                  <Sparkles
                    className="size-7 text-slate-500 dark:text-slate-300"
                    strokeWidth={2.2}
                  />
                ) : resultModal.requires_payout ? (
                  <Banknote
                    className="size-7 text-amber-950"
                    strokeWidth={2.2}
                  />
                ) : resultModal.prize_type === "pro_days" ? (
                  <Crown
                    className="size-7 text-white"
                    strokeWidth={2.2}
                  />
                ) : resultModal.prize_type === "shield" ? (
                  <Shield
                    className="size-7 text-white"
                    strokeWidth={2.2}
                  />
                ) : (
                  <TingCoinIcon size={34} />
                )}
              </div>

              <DialogHeader className="space-y-1 text-center">
                <DialogTitle className="text-lg font-black text-foreground">
                  {resultModal.is_miss
                    ? resultModal.prize_label
                    : `Chúc mừng! ${resultModal.prize_label}`}
                </DialogTitle>
                <DialogDescription className="text-xs font-semibold leading-relaxed text-muted-foreground">
                  {resultModal.message}
                </DialogDescription>
              </DialogHeader>

              {resultModal.requires_payout && resultModal.spin_id ? (
                <button
                  type="button"
                  onClick={() => {
                    const target: PayoutClaimTarget = {
                      source: "spin",
                      id: resultModal.spin_id,
                      prizeLabel: resultModal.prize_label,
                      amountVnd: resultModal.value_amount || 20_000,
                    };
                    setResultModal(null);
                    onOpenPayoutClaim(target);
                  }}
                  className="tactile-btn inline-flex h-12 w-full items-center justify-center gap-2 border-[#D99B00] bg-[#FFC800] px-4 text-sm font-black text-amber-950 hover:brightness-105 cursor-pointer"
                >
                  <Landmark className="size-4" strokeWidth={2.3} />
                  <span>Nhập tài khoản nhận VietQR</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setResultModal(null)}
                  className="tactile-btn inline-flex h-12 w-full items-center justify-center border-[#047857] bg-[#10B981] px-4 text-sm font-black text-white hover:bg-[#059669] cursor-pointer"
                >
                  {resultModal.is_miss ? "Thử lại lần sau" : "Tuyệt vời!"}
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
