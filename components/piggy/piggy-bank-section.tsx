"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  Crown,
  History,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  calculatePiggyStats,
  formatShortCompactVnd,
  PIGGY_ICON_OPTIONS,
  PIGGY_QUICK_DEPOSITS,
  resolvePiggyEmoji,
  type PiggyBankDTO,
  type PiggyLogDTO,
} from "@/src/lib/piggy";
import {
  FREE_LIMITS,
  PRO_LIMIT_REACHED_CODE,
} from "@/src/lib/pro-entitlements";
import {
  getWalletVisual,
  WALLET_COLOR_OPTIONS,
  type WalletColorKey,
  type WalletDTO,
} from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { notifyCoinReward } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const QUICK_GOAL_SUGGESTIONS = [
  { name: "Mua điện thoại", icon: "📱", target: 15_000_000, color: "sky" as WalletColorKey },
  { name: "Đi du lịch", icon: "✈️", target: 5_000_000, color: "emerald" as WalletColorKey },
  { name: "Quỹ dự phòng", icon: "🐷", target: 10_000_000, color: "pink" as WalletColorKey },
  { name: "Quà sinh nhật", icon: "🎁", target: 1_500_000, color: "amber" as WalletColorKey },
];

function formatShortVnTime(iso: string): string {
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

interface PiggyBankSectionProps {
  wallets: WalletDTO[];
  hideNumbers?: boolean;
  onWalletBalanceChanged?: (wallet: WalletDTO) => void;
}

export function PiggyBankSection({
  wallets,
  hideNumbers = false,
  onWalletBalanceChanged,
}: PiggyBankSectionProps) {
  const { isPro, openUpsell } = usePro();
  const [piggies, setPiggies] = React.useState<PiggyBankDTO[]>([]);
  const [logsByPiggy, setLogsByPiggy] = React.useState<
    Record<string, PiggyLogDTO[]>
  >({});
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  // Hiệu ứng đồng xu rơi + "+50k" bay lên từng ống heo
  const [animatingEffect, setAnimatingEffect] = React.useState<
    Record<string, { id: number; label: string; completed: boolean }>
  >({});

  // Chọn ví nguồn mặc định khi đút nhanh ("" = chỉ ghi nhận ngoài ví)
  const [quickSourceWalletId, setQuickSourceWalletId] =
    React.useState<string>("");

  // Dialog Tạo / Sửa ống heo
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingPiggy, setEditingPiggy] = React.useState<PiggyBankDTO | null>(
    null
  );
  const [pName, setPName] = React.useState("");
  const [pTarget, setPTarget] = React.useState("");
  const [pIcon, setPIcon] = React.useState("🐷");
  const [pColor, setPColor] = React.useState<WalletColorKey>("pink");
  const [pDeadline, setPDeadline] = React.useState("");
  const [savingPiggy, setSavingPiggy] = React.useState(false);
  const [deletingPiggy, setDeletingPiggy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Dialog Đút số khác / Rút bớt / Xem lịch sử
  const [detailPiggyId, setDetailPiggyId] = React.useState<string | null>(null);
  const [customMode, setCustomMode] = React.useState<"deposit" | "withdraw">(
    "deposit"
  );
  const [customAmount, setCustomAmount] = React.useState("");
  const [customWalletId, setCustomWalletId] = React.useState("");
  const [customNote, setCustomNote] = React.useState("");
  const [submittingCustom, setSubmittingCustom] = React.useState(false);
  const [customError, setCustomError] = React.useState<string | null>(null);

  const showBanner = React.useCallback((msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => {
      setBannerMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const fetchPiggies = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/piggy", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Không thể tải danh sách ống heo.");
        return;
      }
      setPiggies((json.piggy_banks ?? []) as PiggyBankDTO[]);
      setLogsByPiggy(
        (json.logs_by_piggy ?? {}) as Record<string, PiggyLogDTO[]>
      );
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchPiggies();
  }, [fetchPiggies]);

  const openPiggyCount = React.useMemo(
    () => piggies.filter((p) => !p.is_completed).length,
    [piggies]
  );
  const piggyLimitReached =
    !isPro && openPiggyCount >= (FREE_LIMITS.maxPiggyBanks ?? 3);

  function openCreateDialog(suggestion?: (typeof QUICK_GOAL_SUGGESTIONS)[number]) {
    if (piggyLimitReached) {
      openUpsell("piggy");
      return;
    }
    setEditingPiggy(null);
    setPName(suggestion?.name ?? "");
    setPTarget(suggestion ? String(suggestion.target) : "");
    setPIcon(suggestion?.icon ?? "🐷");
    setPColor(suggestion?.color ?? "pink");
    setPDeadline("");
    setFormError(null);
    setFormOpen(true);
  }

  function openEditDialog(piggy: PiggyBankDTO) {
    setEditingPiggy(piggy);
    setPName(piggy.name);
    setPTarget(String(piggy.target_amount));
    setPIcon(resolvePiggyEmoji(piggy.icon));
    setPColor(piggy.color);
    setPDeadline(piggy.deadline_date ?? "");
    setFormError(null);
    setFormOpen(true);
  }

  function openCustomModal(
    piggy: PiggyBankDTO,
    mode: "deposit" | "withdraw" = "deposit"
  ) {
    setDetailPiggyId(piggy.id);
    setCustomMode(mode);
    setCustomAmount("");
    setCustomWalletId(quickSourceWalletId);
    setCustomNote("");
    setCustomError(null);
  }

  function triggerCoinDropAnimation(
    piggyId: string,
    delta: number,
    justCompleted: boolean
  ) {
    const label =
      delta > 0
        ? `+${formatShortCompactVnd(delta)}`
        : `-${formatShortCompactVnd(Math.abs(delta))}`;
    const effectId = Date.now();
    setAnimatingEffect((prev) => ({
      ...prev,
      [piggyId]: { id: effectId, label, completed: justCompleted },
    }));
    window.setTimeout(() => {
      setAnimatingEffect((prev) => {
        if (prev[piggyId]?.id !== effectId) return prev;
        const copy = { ...prev };
        delete copy[piggyId];
        return copy;
      });
    }, 950);
  }

  // Đút xu 1 chạm ngay trên thẻ với Optimistic UI 0ms + tiếng leng keng!
  async function handleQuickDeposit(piggy: PiggyBankDTO, amount: number) {
    setErrorMessage(null);
    const wasCompleted =
      piggy.is_completed || piggy.current_amount >= piggy.target_amount;
    const nextAmount = piggy.current_amount + amount;
    const justCompleted = !wasCompleted && nextAmount >= piggy.target_amount;

    // 1. Hiệu ứng ngay tức thì (0ms)
    if (justCompleted) {
      playPiggyComplete();
      triggerSparkleBurst();
      showBanner(`🎉 "${piggy.name}" đạt 100% — Đập heo được rồi!`);
    } else {
      playCoinTing();
    }
    triggerCoinDropAnimation(piggy.id, amount, justCompleted);

    // 2. Optimistic UI cập nhật số tiền trên thẻ
    const previousPiggies = piggies;
    setPiggies((prev) =>
      prev.map((row) =>
        row.id === piggy.id
          ? {
              ...row,
              current_amount: nextAmount,
              is_completed: nextAmount >= row.target_amount,
            }
          : row
      )
    );

    // 3. Lưu lên máy chủ ở nền
    try {
      const res = await fetch(`/api/piggy/${piggy.id}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          wallet_id: quickSourceWalletId || null,
          note: `Đút nhanh +${formatShortCompactVnd(amount)}`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPiggies(previousPiggies);
        setErrorMessage(json.error || "Không thể đút xu lúc này.");
        return;
      }

      if (json.piggy) {
        setPiggies((prev) =>
          prev.map((row) =>
            row.id === piggy.id ? (json.piggy as PiggyBankDTO) : row
          )
        );
      }
      if (json.log) {
        setLogsByPiggy((prev) => ({
          ...prev,
          [piggy.id]: [json.log as PiggyLogDTO, ...(prev[piggy.id] ?? [])],
        }));
      }
      if (json.wallet) {
        onWalletBalanceChanged?.(json.wallet as WalletDTO);
      }
      if (json.coin_reward?.granted > 0) {
        notifyCoinReward(json.coin_reward);
      }
      window.dispatchEvent(new CustomEvent("tingvi:quest-refresh"));
    } catch {
      setPiggies(previousPiggies);
      setErrorMessage("Mất kết nối mạng khi đút xu.");
    }
  }

  async function handleSubmitCustomDeposit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const targetPiggy = piggies.find((p) => p.id === detailPiggyId);
    if (!targetPiggy) return;

    setCustomError(null);
    const absAmount = Math.round(Number(customAmount));
    if (!Number.isFinite(absAmount) || absAmount <= 0) {
      setCustomError("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }

    const delta = customMode === "withdraw" ? -absAmount : absAmount;
    if (delta < 0 && Math.abs(delta) > targetPiggy.current_amount) {
      setCustomError("Số tiền rút lớn hơn số đang có trong ống heo rồi!");
      return;
    }

    setSubmittingCustom(true);
    try {
      const res = await fetch(`/api/piggy/${targetPiggy.id}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: delta,
          wallet_id: customWalletId || null,
          note: customNote.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCustomError(json.error || "Không thể cập nhật ống heo.");
        return;
      }

      if (json.piggy) {
        setPiggies((prev) =>
          prev.map((row) =>
            row.id === targetPiggy.id ? (json.piggy as PiggyBankDTO) : row
          )
        );
      }
      if (json.log) {
        setLogsByPiggy((prev) => ({
          ...prev,
          [targetPiggy.id]: [
            json.log as PiggyLogDTO,
            ...(prev[targetPiggy.id] ?? []),
          ],
        }));
      }
      if (json.wallet) {
        onWalletBalanceChanged?.(json.wallet as WalletDTO);
      }

      setCustomAmount("");
      setCustomNote("");

      if (json.just_completed) {
        playPiggyComplete();
        triggerSparkleBurst();
        showBanner(`🎉 "${targetPiggy.name}" đạt 100% — Đập heo được rồi!`);
      } else if (delta > 0) {
        playCoinTing();
        triggerCoinDropAnimation(targetPiggy.id, delta, false);
      }
      if (json.coin_reward?.granted > 0) {
        notifyCoinReward(json.coin_reward);
      }
      window.dispatchEvent(new CustomEvent("tingvi:quest-refresh"));
      setDetailPiggyId(null);
    } catch {
      setCustomError("Lỗi kết nối máy chủ.");
    } finally {
      setSubmittingCustom(false);
    }
  }

  async function handleSavePiggy(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const trimmed = pName.trim();
    if (!trimmed) {
      setFormError("Nhập tên mục tiêu nhé!");
      return;
    }
    const targetAmt = Math.round(Number(pTarget));
    if (!Number.isFinite(targetAmt) || targetAmt <= 0) {
      setFormError("Số tiền mục tiêu phải lớn hơn 0.");
      return;
    }

    setSavingPiggy(true);
    try {
      const res = await fetch("/api/piggy", {
        method: editingPiggy ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingPiggy ? { id: editingPiggy.id } : {}),
          name: trimmed,
          target_amount: targetAmt,
          icon: pIcon,
          color: pColor,
          deadline_date: pDeadline || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403 && json.code === PRO_LIMIT_REACHED_CODE) {
          setFormOpen(false);
          openUpsell("piggy");
          return;
        }
        setFormError(json.error || "Không thể lưu ống heo.");
        return;
      }

      setFormOpen(false);
      triggerSparkleBurst();
      playCoinTing();
      showBanner(editingPiggy ? "Đã cập nhật ống heo!" : "Đã tạo ống heo mới!");
      await fetchPiggies();
    } catch {
      setFormError("Lỗi kết nối máy chủ.");
    } finally {
      setSavingPiggy(false);
    }
  }

  async function handleDeletePiggy() {
    if (!editingPiggy) return;
    setDeletingPiggy(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/piggy?id=${editingPiggy.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(json.error || "Không thể xóa ống heo.");
        return;
      }
      setFormOpen(false);
      setPiggies((prev) => prev.filter((p) => p.id !== editingPiggy.id));
      showBanner(`Đã xóa ống heo "${editingPiggy.name}".`);
    } catch {
      setFormError("Lỗi kết nối máy chủ.");
    } finally {
      setDeletingPiggy(false);
    }
  }

  const totalSaved = React.useMemo(
    () => piggies.reduce((sum, p) => sum + p.current_amount, 0),
    [piggies]
  );

  const detailPiggy = React.useMemo(
    () => piggies.find((p) => p.id === detailPiggyId) ?? null,
    [piggies, detailPiggyId]
  );
  const detailLogs = detailPiggy ? logsByPiggy[detailPiggy.id] ?? [] : [];

  return (
    <div className="space-y-4">
      {bannerMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] px-3.5 py-2.5 text-emerald-950 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
        >
          <TingViMascot variant="piggy" className="size-8 shrink-0" />
          <p className="text-xs font-extrabold">{bannerMessage}</p>
        </div>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* Thẻ tổng tiền đang nuôi heo + nút tạo mới */}
      <Card className="border-pink-200 bg-gradient-to-br from-[#FFE4EC]/85 via-card to-[#FEF3C7]/45 dark:border-pink-900/70 dark:from-rose-950/35 dark:via-card dark:to-amber-950/20">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-extrabold text-muted-foreground">
                  Tổng tiền đang nuôi heo ({piggies.length} mục tiêu)
                </p>
                {!isPro && (
                  <span className="rounded-full bg-card/85 px-2 py-0.5 text-[10px] font-black text-muted-foreground tabular-nums">
                    Đang dùng {openPiggyCount}/{FREE_LIMITS.maxPiggyBanks} ống heo
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-2xl sm:text-3xl font-black text-foreground tabular-nums whitespace-nowrap">
                {hideNumbers ? "•••••• đ" : formatVND(totalSaved)}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={piggyLimitReached ? "default" : "accent"}
              onClick={() => openCreateDialog()}
              className={cn(
                "shrink-0",
                piggyLimitReached &&
                  "border-amber-500 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 font-black"
              )}
            >
              {piggyLimitReached ? (
                <>
                  <Crown className="size-4" />
                  <span>Không giới hạn</span>
                </>
              ) : (
                <>
                  <Plus className="size-4" />
                  <span>Thêm heo</span>
                </>
              )}
            </Button>
          </div>

          {/* Chọn nguồn tiền đút nhanh (tùy chọn trừ từ ví hay ngoài ví) */}
          {wallets.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
              <span className="shrink-0 text-[11px] font-extrabold text-muted-foreground">
                Đút từ:
              </span>
              <button
                type="button"
                onClick={() => setQuickSourceWalletId("")}
                className={cn(
                  "min-h-8 shrink-0 rounded-full border-2 px-2.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer",
                  quickSourceWalletId === ""
                    ? "border-rose-400 bg-[#FFE4EC] text-rose-800 dark:border-rose-500 dark:bg-rose-950/70 dark:text-rose-200"
                    : "border-border bg-card text-muted-foreground"
                )}
              >
                Ngoài ví
              </button>
              {wallets.map((w) => {
                const active = quickSourceWalletId === w.id;
                const vis = getWalletVisual(w.color, w.type);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setQuickSourceWalletId(w.id)}
                    className={cn(
                      "min-h-8 shrink-0 rounded-full border-2 px-2.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer",
                      active
                        ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/70 dark:text-emerald-200"
                        : "border-border bg-card text-muted-foreground"
                    )}
                  >
                    {vis.emoji} {w.name}
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danh sách các Ống heo */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-44 w-full rounded-3xl" />
          <Skeleton className="h-44 w-full rounded-3xl" />
        </div>
      ) : piggies.length === 0 ? (
        <Card className="border-2 border-dashed border-pink-200 dark:border-pink-900/70">
          <CardContent className="flex flex-col items-center gap-3 px-4 py-7 text-center">
            <TingViMascot variant="piggy" animated className="size-20" />
            <div className="space-y-1">
              <p className="text-base font-black text-foreground">
                Nuôi chú heo mục tiêu đầu tiên!
              </p>
              <p className="text-xs font-semibold text-muted-foreground max-w-xs">
                Mỗi lần đút ống heo nghe tiếng leng keng vui tai và tặng thêm +10 Điểm Ting.
              </p>
            </div>
            <div className="grid w-full max-w-sm grid-cols-2 gap-2 pt-1">
              {QUICK_GOAL_SUGGESTIONS.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => openCreateDialog(s)}
                  className="flex min-h-11 items-center gap-2 rounded-2xl border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card px-3 py-2 text-left text-xs font-extrabold active:border-b-0 active:translate-y-[3px] dark:border-b-[#151A28] cursor-pointer"
                >
                  <span className="text-base leading-none">{s.icon}</span>
                  <span className="truncate">{s.name}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {piggies.map((piggy) => {
            const stats = calculatePiggyStats(piggy);
            const vis = getWalletVisual(piggy.color);
            const emoji = resolvePiggyEmoji(piggy.icon);
            const effect = animatingEffect[piggy.id];

            return (
              <Card
                key={piggy.id}
                className={cn(
                  "relative overflow-visible transition-transform",
                  vis.cardBg,
                  effect?.completed && "animate-[tingvi-wiggle_0.45s_ease-in-out]"
                )}
              >
                {/* Hiệu ứng đồng xu rơi + "+50k" bay lên */}
                {effect && (
                  <div
                    key={effect.id}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-3 z-20 flex flex-col items-center"
                  >
                    <span className="text-2xl animate-[tingvi-coin-drop_0.75s_ease-out_forwards]">
                      🪙
                    </span>
                    <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white shadow-sm animate-[tingvi-plus-float_0.85s_ease-out_forwards]">
                      {effect.label}
                    </span>
                  </div>
                )}

                <CardContent className="p-4 space-y-3">
                  {/* Dòng đầu: Emoji + Tên + Phần trăm + Sửa/Lịch sử */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-card text-2xl shadow-xs ring-2 ring-border">
                        {emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-base font-black text-foreground">
                            {piggy.name}
                          </p>
                          {stats.completed && (
                            <Badge className="rounded-full bg-emerald-500 text-white hover:bg-emerald-500 text-[10px] font-black">
                              <Sparkles className="mr-0.5 size-3" />
                              Đập heo được rồi!
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs font-extrabold text-muted-foreground tabular-nums">
                          {hideNumbers
                            ? "•••• / ••••"
                            : `${formatVND(piggy.current_amount)} / ${formatVND(piggy.target_amount)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openCustomModal(piggy, "deposit")}
                        aria-label="Xem lịch sử và rút bớt"
                        className="inline-flex size-8 items-center justify-center rounded-xl border bg-card/90 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <History className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditDialog(piggy)}
                        aria-label="Sửa ống heo"
                        className="inline-flex size-8 items-center justify-center rounded-xl border bg-card/90 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Thanh tiến độ pastel đầy đặn */}
                  <div className="space-y-1">
                    <div className="relative h-3.5 w-full overflow-hidden rounded-full border border-black/5 bg-white/90 dark:bg-[#131722]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          stats.completed
                            ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                            : "bg-gradient-to-r from-rose-400 via-pink-400 to-amber-400"
                        )}
                        style={{ width: `${Math.max(4, stats.percent)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                      <span className="text-foreground tabular-nums">
                        {stats.percent}%
                      </span>
                      <span className="truncate text-muted-foreground tabular-nums">
                        {stats.completed
                          ? "Chúc mừng bạn đã đạt mục tiêu!"
                          : stats.dailyNeed !== null
                            ? `Cần để dành ${formatShortCompactVnd(stats.dailyNeed)}/ngày`
                            : `Còn thiếu ${hideNumbers ? "••••" : formatShortCompactVnd(stats.remaining)}`}
                      </span>
                    </div>
                  </div>

                  {/* Dải nút đút xu 1 chạm ngay trên thẻ */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                    {PIGGY_QUICK_DEPOSITS.map((btn) => (
                      <button
                        key={btn.amount}
                        type="button"
                        onClick={() => void handleQuickDeposit(piggy, btn.amount)}
                        className="min-h-9 shrink-0 rounded-full border-2 border-emerald-600 border-b-3 border-b-emerald-700 bg-emerald-500 px-3 py-1 text-xs font-black text-white tabular-nums transition-all hover:bg-emerald-400 active:border-b-0 active:translate-y-0.5 cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => openCustomModal(piggy, "deposit")}
                      className="min-h-9 shrink-0 rounded-full border-2 border-border border-b-3 border-b-[#DCD3C4] bg-card px-3 py-1 text-xs font-extrabold text-foreground active:border-b-0 active:translate-y-0.5 dark:border-b-[#151A28] cursor-pointer"
                    >
                      Số khác
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* DIALOG TẠO / SỬA ỐNG HEO                                          */}
      {/* ================================================================= */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-base font-black">
                {editingPiggy ? "Sửa ống heo" : "Tạo ống heo mục tiêu"}
              </DialogTitle>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleSavePiggy}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
              {formError && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-bold">
                    {formError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold">Chọn biểu tượng</Label>
                <div className="grid grid-cols-6 gap-1.5">
                  {PIGGY_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPIcon(opt.key)}
                      title={opt.label}
                      className={cn(
                        "flex h-11 items-center justify-center rounded-2xl border-2 text-xl transition-all active:scale-90 cursor-pointer",
                        pIcon === opt.key
                          ? "border-rose-400 bg-[#FFE4EC] dark:border-rose-500 dark:bg-rose-950/60"
                          : "border-border bg-card"
                      )}
                    >
                      {opt.key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="piggy-name" className="text-xs font-extrabold">
                  Tên mục tiêu
                </Label>
                <Input
                  id="piggy-name"
                  placeholder="VD: Mua điện thoại, Đi Đà Lạt..."
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  maxLength={50}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="piggy-target" className="text-xs font-extrabold">
                  Số tiền mục tiêu (VNĐ)
                </Label>
                <MoneyInput
                  id="piggy-target"
                  placeholder="5.000.000"
                  value={pTarget}
                  onValueChange={setPTarget}
                  className="font-black tabular-nums"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="piggy-deadline" className="text-xs font-extrabold">
                  Ngày dự kiến đạt được (không bắt buộc)
                </Label>
                <Input
                  id="piggy-deadline"
                  type="date"
                  value={pDeadline}
                  onChange={(e) => setPDeadline(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold">Màu pastel</Label>
                <div className="flex flex-wrap gap-2">
                  {WALLET_COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setPColor(c.key)}
                      aria-label={c.label}
                      className={cn(
                        "size-9 rounded-full border-2 transition-transform active:scale-90 cursor-pointer",
                        c.swatchClass,
                        pColor === c.key
                          ? "scale-110 border-foreground ring-2 ring-foreground/20"
                          : "border-transparent opacity-80"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
              {editingPiggy && (
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  disabled={deletingPiggy || savingPiggy}
                  onClick={() => void handleDeletePiggy()}
                  aria-label="Xóa ống heo"
                >
                  {deletingPiggy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                variant="accent"
                disabled={savingPiggy || deletingPiggy}
                className="flex-1"
              >
                {savingPiggy && <Loader2 className="size-4 animate-spin" />}
                <span>{editingPiggy ? "Lưu thay đổi" : "Tạo ống heo"}</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG ĐÚT SỐ KHÁC / RÚT BỚT + LỊCH SỬ ĐÚT XU                     */}
      {/* ================================================================= */}
      <Dialog
        open={Boolean(detailPiggy)}
        onOpenChange={(open) => {
          if (!open) setDetailPiggyId(null);
        }}
      >
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          {detailPiggy && (
            <>
              <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-base font-black">
                    <span className="text-xl">
                      {resolvePiggyEmoji(detailPiggy.icon)}
                    </span>
                    <span className="truncate">{detailPiggy.name}</span>
                  </DialogTitle>
                </DialogHeader>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5">
                <form onSubmit={handleSubmitCustomDeposit} className="space-y-3">
                  {/* Chuyển Đút thêm / Rút bớt */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-border bg-muted/50 p-1">
                    <button
                      type="button"
                      onClick={() => setCustomMode("deposit")}
                      className={cn(
                        "inline-flex min-h-9 items-center justify-center gap-1 rounded-xl text-xs font-black cursor-pointer",
                        customMode === "deposit"
                          ? "bg-emerald-500 text-white"
                          : "text-muted-foreground"
                      )}
                    >
                      <ArrowDownCircle className="size-3.5" />
                      <span>Đút thêm xu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomMode("withdraw")}
                      className={cn(
                        "inline-flex min-h-9 items-center justify-center gap-1 rounded-xl text-xs font-black cursor-pointer",
                        customMode === "withdraw"
                          ? "bg-rose-500 text-white"
                          : "text-muted-foreground"
                      )}
                    >
                      <ArrowUpCircle className="size-3.5" />
                      <span>Rút bớt</span>
                    </button>
                  </div>

                  {customError && (
                    <Alert variant="destructive" className="rounded-2xl border-2">
                      <AlertCircle className="size-4" />
                      <AlertDescription className="text-xs font-bold">
                        {customError}
                      </AlertDescription>
                    </Alert>
                  )}

                  <MoneyInput
                    placeholder="Nhập số tiền (VNĐ)"
                    value={customAmount}
                    onValueChange={setCustomAmount}
                    className="text-lg font-black tabular-nums"
                    required
                  />

                  {/* Chọn trừ/hoàn ví nào */}
                  {wallets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCustomWalletId("")}
                        className={cn(
                          "min-h-8 rounded-full border-2 px-2.5 text-[11px] font-extrabold cursor-pointer",
                          customWalletId === ""
                            ? "border-rose-400 bg-[#FFE4EC] text-rose-800 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200"
                            : "border-border bg-card text-muted-foreground"
                        )}
                      >
                        Không trừ ví
                      </button>
                      {wallets.map((w) => {
                        const vis = getWalletVisual(w.color, w.type);
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setCustomWalletId(w.id)}
                            className={cn(
                              "min-h-8 rounded-full border-2 px-2.5 text-[11px] font-extrabold cursor-pointer",
                              customWalletId === w.id
                                ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200"
                                : "border-border bg-card text-muted-foreground"
                            )}
                          >
                            {vis.emoji} {w.name}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <Input
                    placeholder="Ghi chú ngắn (tùy chọn)..."
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    maxLength={120}
                  />

                  <Button
                    type="submit"
                    size="lg"
                    variant={customMode === "deposit" ? "default" : "accent"}
                    disabled={submittingCustom}
                    className="w-full"
                  >
                    {submittingCustom && (
                      <Loader2 className="size-4 animate-spin" />
                    )}
                    <span>
                      {customMode === "deposit"
                        ? "Đút xu ngay 🪙"
                        : "Xác nhận rút bớt"}
                    </span>
                  </Button>
                </form>

                {/* Lịch sử đút / rút gọn */}
                <div className="space-y-2 border-t-2 border-border pt-3">
                  <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                    Lịch sử gần đây ({detailLogs.length})
                  </p>
                  {detailLogs.length === 0 ? (
                    <p className="rounded-2xl border border-dashed py-4 text-center text-xs font-semibold text-muted-foreground">
                      Chưa có lượt đút xu nào.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {detailLogs.slice(0, 12).map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border bg-muted/25 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-foreground">
                              {log.note ||
                                (log.amount > 0 ? "Đút heo" : "Rút bớt")}
                            </p>
                            <p className="text-[10px] font-bold text-muted-foreground">
                              {log.wallet_name ? `${log.wallet_name} · ` : ""}
                              {formatShortVnTime(log.created_at)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 font-black tabular-nums",
                              log.amount >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            )}
                          >
                            {log.amount >= 0 ? "+" : ""}
                            {formatVND(log.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
