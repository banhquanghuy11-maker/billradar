"use client";

import * as React from "react";
import {
  AlertTriangle,
  Gauge,
  Loader2,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import type { WheelPrizeDTO } from "@/src/lib/lucky-wheel";
import {
  computeMonthlyBudgetUsage,
  type RewardEconomySettingsDTO,
} from "@/src/lib/reward-economy";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  AdminPointsAdjustCard,
  type AdminPointAdjustmentRow,
} from "./admin-points-adjust-card";
import type { AdminUserRow } from "./admin-types";

interface MonthlyStatsDTO {
  monthKey: string;
  monthlyBudgetVnd: number;
  effectiveMonthlyBudgetVnd: number;
  spentVnd: number;
  pendingVnd: number;
  monthlyUsedVnd: number;
  remainingBudgetVnd: number;
  weeklySpentVnd: number;
  weeklyPendingVnd: number;
  weeklyUsedVnd: number;
  weeklyCapVnd: number;
  proRevenueMonthVnd: number;
  netBalanceVnd: number;
}

interface RewardBudgetPanelProps {
  users: AdminUserRow[];
  onNotice: (type: "success" | "error", text: string) => void;
}

export function RewardBudgetPanel({ users, onNotice }: RewardBudgetPanelProps) {
  const [settings, setSettings] = React.useState<RewardEconomySettingsDTO | null>(
    null
  );
  const [stats, setStats] = React.useState<MonthlyStatsDTO | null>(null);
  const [prizes, setPrizes] = React.useState<WheelPrizeDTO[]>([]);
  const [adjustments, setAdjustments] = React.useState<
    AdminPointAdjustmentRow[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const loadEconomy = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/reward-economy", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Không tải được dữ liệu Quỹ thưởng.");
        return;
      }
      setSettings(json.settings as RewardEconomySettingsDTO);
      setStats(json.monthlyStats as MonthlyStatsDTO);
      setPrizes((json.prizes ?? []) as WheelPrizeDTO[]);
      setAdjustments((json.recentAdjustments ?? []) as AdminPointAdjustmentRow[]);
    } catch {
      onNotice("error", "Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [onNotice]);

  React.useEffect(() => {
    void loadEconomy();
  }, [loadEconomy]);

  async function savePatch(payload: {
    settings?: Partial<RewardEconomySettingsDTO>;
    prizes?: WheelPrizeDTO[];
  }) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/reward-economy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: payload.settings,
          prizes: payload.prizes?.map((p) => ({
            id: p.id,
            code: p.code,
            weight: p.weight,
            remaining_stock: p.remaining_stock,
            monthly_limit: p.monthly_limit,
            min_active_days: p.min_active_days,
            is_active: p.is_active,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Chưa lưu được cấu hình.");
        return;
      }
      if (json.settings) setSettings(json.settings as RewardEconomySettingsDTO);
      if (json.monthlyStats) setStats(json.monthlyStats as MonthlyStatsDTO);
      if (json.prizes) setPrizes(json.prizes as WheelPrizeDTO[]);
      onNotice("success", json.message || "Đã lưu cấu hình Quỹ thưởng!");
    } catch {
      onNotice("error", "Lỗi kết nối khi lưu cấu hình.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !settings || !stats) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-44 w-full rounded-3xl" />
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-3xl" />
      </div>
    );
  }

  const usage = computeMonthlyBudgetUsage({
    monthlyBudgetVnd: stats.effectiveMonthlyBudgetVnd,
    spentVnd: stats.spentVnd,
    pendingVnd: stats.pendingVnd,
  });
  const weeklyUsedPercent =
    stats.weeklyCapVnd > 0
      ? Math.min(100, Math.round((stats.weeklyUsedVnd / stats.weeklyCapVnd) * 100))
      : 0;

  const barColor =
    usage.tone === "danger"
      ? "bg-rose-500"
      : usage.tone === "warning"
        ? "bg-amber-400"
        : "bg-emerald-500";

  return (
    <div className="space-y-4">
      {/* KHỐI 1: ĐỒNG HỒ QUỸ THƯỞNG THÁNG NÀY + CẦU DAO KHẨN CẤP */}
      <Card
        className={cn(
          settings.emergency_pause_cash_prizes || usage.tone === "danger"
            ? "border-rose-300 dark:border-rose-800"
            : usage.tone === "warning"
              ? "border-amber-300 dark:border-amber-800"
              : "border-emerald-200 dark:border-emerald-900/70"
        )}
      >
        <CardContent className="p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/70 dark:text-amber-300">
                <Gauge className="size-4" />
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-black text-foreground">
                  Quỹ Thưởng tháng {stats.monthKey}
                </h2>
                <p className="text-[11px] font-bold text-muted-foreground">
                  Quà thật chỉ mở theo doanh thu Pro đã có
                </p>
              </div>
            </div>

            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-black tabular-nums",
                usage.tone === "danger"
                  ? "bg-rose-500 text-white"
                  : usage.tone === "warning"
                    ? "bg-amber-400 text-amber-950"
                    : "bg-[#E8FBF3] text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
              )}
            >
              Đã dùng {usage.usedPercent}%
            </span>
          </div>

          {/* 4 chỉ số khóa lỗ */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/50 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
              <p className="text-[10px] font-bold text-muted-foreground">
                Doanh thu Pro tháng này
              </p>
              <p className="text-sm font-black tabular-nums text-foreground">
                {formatVND(stats.proRevenueMonthVnd)}
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">
                Quỹ thưởng tự mở
              </p>
              <p className="text-sm font-black tabular-nums text-foreground">
                {formatVND(stats.effectiveMonthlyBudgetVnd)}
              </p>
              <p className="text-[9px] font-bold text-muted-foreground">
                Trần {formatVND(settings.monthly_budget_vnd)}
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">
                Đã cam kết phát
              </p>
              <p className="text-sm font-black tabular-nums text-foreground">
                {formatVND(stats.monthlyUsedVnd)}
              </p>
              <p className="text-[9px] font-bold text-muted-foreground">
                Trả {formatVND(stats.spentVnd)} · Chờ{" "}
                {formatVND(stats.pendingVnd)}
              </p>
              <p className="text-[9px] font-bold text-muted-foreground">
                Tuần: {formatVND(stats.weeklyUsedVnd)} /{" "}
                {stats.weeklyCapVnd === 0
                  ? "không giới hạn"
                  : formatVND(stats.weeklyCapVnd)}
              </p>
              {stats.weeklyCapVnd > 0 && (
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${weeklyUsedPercent}%` }}
                  />
                </div>
              )}
            </div>
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">
                Lãi ròng giữ lại
              </p>
              <p
                className={cn(
                  "text-sm font-black tabular-nums",
                  stats.netBalanceVnd >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                )}
              >
                {stats.netBalanceVnd >= 0 ? "+" : ""}
                {formatVND(stats.netBalanceVnd)}
              </p>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-all duration-500", barColor)}
              style={{ width: `${usage.usedPercent}%` }}
            />
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-[10px] font-extrabold text-muted-foreground">
                  Trần chi tối đa / tháng
                </Label>
                <MoneyInput
                  value={String(settings.monthly_budget_vnd)}
                  onValueChange={(v) =>
                    setSettings((prev) =>
                      prev
                        ? {
                            ...prev,
                            monthly_budget_vnd: Math.min(
                              50_000,
                              Math.max(0, Math.round(Number(v) || 0))
                            ),
                          }
                        : prev
                    )
                  }
                  className="h-9 text-xs font-black tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-extrabold text-muted-foreground">
                  Trích % từ doanh thu Pro
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={settings.revenue_share_percent}
                  onChange={(e) => {
                    const value = Math.min(
                      100,
                      Math.max(0, Math.trunc(Number(e.target.value) || 0))
                    );
                    setSettings((prev) =>
                      prev
                        ? { ...prev, revenue_share_percent: value }
                        : prev
                    );
                  }}
                  className="h-9 text-xs font-black tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-extrabold text-muted-foreground">
                  Trần rải đều / tuần
                </Label>
                <MoneyInput
                  value={String(settings.weekly_cap_vnd)}
                  onValueChange={(v) =>
                    setSettings((prev) =>
                      prev
                        ? {
                            ...prev,
                            weekly_cap_vnd: Math.min(
                              50_000,
                              Math.max(0, Math.round(Number(v) || 0))
                            ),
                          }
                        : prev
                    )
                  }
                  className="h-9 text-xs font-black tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-extrabold text-muted-foreground">
                  Quỹ mồi khởi động
                </Label>
                <MoneyInput
                  value={String(settings.seed_budget_vnd)}
                  onValueChange={(v) =>
                    setSettings((prev) =>
                      prev
                        ? {
                            ...prev,
                            seed_budget_vnd: Math.min(
                              50_000,
                              Math.max(0, Math.round(Number(v) || 0))
                            ),
                          }
                        : prev
                    )
                  }
                  className="h-9 text-xs font-black tabular-nums"
                />
              </div>
            </div>

            <p className="text-[10px] font-bold text-muted-foreground">
              Để quỹ mồi 0đ là cam kết không bao giờ lỗ. Trần tuần 0đ nghĩa là
              không giới hạn riêng theo tuần.
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void savePatch({
                    settings: {
                      monthly_budget_vnd: settings.monthly_budget_vnd,
                      revenue_share_percent: settings.revenue_share_percent,
                      weekly_cap_vnd: settings.weekly_cap_vnd,
                      seed_budget_vnd: settings.seed_budget_vnd,
                    },
                  })
                }
                className="font-black"
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                Lưu giới hạn quỹ
              </Button>

              <div
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-2xl border-2 px-3 py-2",
                  settings.emergency_pause_cash_prizes
                    ? "border-rose-400 bg-[#FFE4EC] dark:border-rose-700 dark:bg-rose-950/55"
                    : "border-border bg-card"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="size-4 shrink-0 text-rose-500" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-foreground">
                      Khóa khẩn cấp Lì xì tiền mặt
                    </p>
                    <p className="truncate text-[10px] font-bold text-muted-foreground">
                      {settings.emergency_pause_cash_prizes
                        ? "Đang khóa — chỉ còn quà 0đ"
                        : "Đang mở theo quỹ đã duyệt"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={settings.emergency_pause_cash_prizes}
                  disabled={saving}
                  onCheckedChange={(checked) => {
                    setSettings((prev) =>
                      prev
                        ? { ...prev, emergency_pause_cash_prizes: checked }
                        : prev
                    );
                    void savePatch({
                      settings: { emergency_pause_cash_prizes: checked },
                    });
                  }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KHỐI 3: CHỈNH NHANH KINH TẾ ĐIỂM & 6 Ô VÒNG QUAY */}
      <Card>
        <CardContent className="p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-[#F3E8FF] text-violet-600 dark:bg-violet-950/70 dark:text-violet-300">
                <SlidersHorizontal className="size-4" />
              </span>
              <h2 className="text-sm sm:text-base font-black text-foreground">
                Kinh tế Điểm &amp; 8 Ô Vòng quay
              </h2>
            </div>

            <Button
              type="button"
              size="xs"
              disabled={saving}
              onClick={() => void savePatch({ settings, prizes })}
            >
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              <span>Lưu cấu hình</span>
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(
              [
                { key: "wheel_spin_cost", label: "Phí quay (điểm)" },
                { key: "wheel_max_daily_spins", label: "Lượt quay/ngày" },
                { key: "daily_checkin_points", label: "Điểm danh ngày" },
                { key: "referral_signup_referrer_points", label: "Mời bạn (người mời)" },
                { key: "referral_active_bonus_points", label: "Thưởng bạn ghi 3 ngày" },
                { key: "weekly_share_points", label: "Chia sẻ tuần" },
              ] as const
            ).map((field) => (
              <div key={field.key} className="space-y-1">
                <Label className="text-[11px] font-extrabold text-muted-foreground">
                  {field.label}
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={settings[field.key]}
                  onChange={(e) => {
                    const val = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                    setSettings((prev) =>
                      prev ? { ...prev, [field.key]: val } : prev
                    );
                  }}
                  className="h-9 text-xs font-black tabular-nums"
                />
              </div>
            ))}
          </div>

          {/* Bảng gọn 8 ô Vòng quay (tỉ lệ weight & tồn kho — hiển thị rõ Light & Dark Mode) */}
          <div className="space-y-1.5 border-t border-border/70 pt-3">
            <p className="text-[11px] font-black text-muted-foreground">
              Tỉ lệ trúng (Weight) &amp; Tồn kho 8 ô Vòng quay:
            </p>
            {prizes.map((p) => (
              <div
                key={p.code || p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-card px-3 py-2 text-xs"
              >
                <div className="flex min-w-[140px] flex-1 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-full border border-black/15 dark:border-white/25"
                    style={{ backgroundColor: p.color || "#10B981" }}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">
                      {p.name || p.short_label || p.code}
                    </p>
                    <p className="truncate text-[10px] font-medium text-muted-foreground">
                      {p.short_label} · {p.code}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
                    <span>Tỉ lệ</span>
                    <Input
                      type="number"
                      min={0}
                      max={500}
                      value={p.weight}
                      onChange={(e) => {
                        const w = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                        setPrizes((prev) =>
                          prev.map((row) =>
                            row.code === p.code ? { ...row, weight: w } : row
                          )
                        );
                      }}
                      className="h-8 w-14 text-center text-xs font-black tabular-nums"
                    />
                  </label>
                  {p.monthly_limit !== null && (
                    <label className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
                      <span>Kho</span>
                      <Input
                        type="number"
                        min={0}
                        max={999}
                        value={p.remaining_stock ?? 0}
                        onChange={(e) => {
                          const s = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                          setPrizes((prev) =>
                            prev.map((row) =>
                              row.code === p.code
                                ? { ...row, remaining_stock: s }
                                : row
                            )
                          );
                        }}
                        className="h-8 w-14 text-center text-xs font-black tabular-nums"
                      />
                    </label>
                  )}
                  <Switch
                    checked={p.is_active}
                    onCheckedChange={(checked) =>
                      setPrizes((prev) =>
                        prev.map((row) =>
                          row.code === p.code ? { ...row, is_active: checked } : row
                        )
                      )
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* KHỐI 4: CỘNG / TRỪ ĐIỂM TING CHO USER */}
      <AdminPointsAdjustCard
        users={users}
        adjustments={adjustments}
        onAdjusted={(newRow) => {
          if (newRow) {
            setAdjustments((prev) => [newRow, ...prev.slice(0, 19)]);
          }
        }}
        onNotice={onNotice}
      />
    </div>
  );
}
