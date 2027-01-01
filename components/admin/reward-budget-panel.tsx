"use client";

import * as React from "react";
import {
  AlertTriangle,
  Gauge,
  Loader2,
  Save,
  SlidersHorizontal,
  TrendingUp,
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
  spentVnd: number;
  pendingVnd: number;
  remainingBudgetVnd: number;
  proRevenueThisMonthVnd: number;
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
    monthlyBudgetVnd: settings.monthly_budget_vnd,
    spentVnd: stats.spentVnd,
    pendingVnd: stats.pendingVnd,
  });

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
                  Tự ngắt quà tiền mặt / card ngay khi chạm trần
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

          {/* 4 ô số liệu Quỹ Thưởng */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">Trần tháng</p>
              <p className="text-sm font-black tabular-nums text-foreground">
                {formatVND(settings.monthly_budget_vnd)}
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">Đã chi</p>
              <p className="text-sm font-black tabular-nums text-rose-600 dark:text-rose-400">
                {formatVND(stats.spentVnd)}
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">Đang chờ duyệt</p>
              <p className="text-sm font-black tabular-nums text-amber-600 dark:text-amber-400">
                {formatVND(stats.pendingVnd)}
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-2.5">
              <p className="text-[10px] font-bold text-muted-foreground">Còn lại</p>
              <p className="text-sm font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatVND(usage.remainingVnd)}
              </p>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-all duration-500", barColor)}
              style={{ width: `${usage.usedPercent}%` }}
            />
          </div>

          {/* Chỉnh trần tháng + Công tắc Khóa khẩn cấp */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-extrabold text-muted-foreground">
                  Chỉnh trần tháng (VNĐ)
                </p>
                <MoneyInput
                  value={String(settings.monthly_budget_vnd)}
                  onValueChange={(v) =>
                    setSettings((prev) =>
                      prev
                        ? {
                            ...prev,
                            monthly_budget_vnd: Math.max(
                              0,
                              Math.round(Number(v) || 0)
                            ),
                          }
                        : prev
                    )
                  }
                  className="mt-0.5 h-8 border-0 p-0 text-sm font-black tabular-nums shadow-none focus-visible:ring-0"
                />
              </div>
              <Button
                type="button"
                size="xs"
                disabled={saving}
                onClick={() =>
                  void savePatch({
                    settings: {
                      monthly_budget_vnd: settings.monthly_budget_vnd,
                    },
                  })
                }
              >
                Lưu
              </Button>
            </div>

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
                    🛑 Khóa khẩn cấp quà tiền/card
                  </p>
                  <p className="truncate text-[10px] font-bold text-muted-foreground">
                    {settings.emergency_pause_cash_prizes
                      ? "Đang khóa — 100% rơi vào quà 0đ"
                      : "Đang mở theo trần ngân sách"}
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
        </CardContent>
      </Card>

      {/* KHỐI 2: ĐỐI CHIẾU KINH DOANH THÁNG NÀY */}
      <Card>
        <CardContent className="p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/70 dark:text-sky-300">
              <TrendingUp className="size-4" />
            </span>
            <h2 className="text-sm sm:text-base font-black text-foreground">
              Đối chiếu Kinh doanh tháng {stats.monthKey}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border-2 border-emerald-200/80 bg-[#E8FBF3]/45 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
              <p className="text-[10px] font-extrabold text-muted-foreground">
                Thu gói Pro
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatVND(stats.proRevenueThisMonthVnd)}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-rose-200/80 bg-[#FFE4EC]/40 p-2.5 dark:border-rose-900/60 dark:bg-rose-950/25">
              <p className="text-[10px] font-extrabold text-muted-foreground">
                Chi quỹ thưởng
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                {formatVND(stats.spentVnd)}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
              <p className="text-[10px] font-extrabold text-muted-foreground">
                Cân đối ròng
              </p>
              <p
                className={cn(
                  "mt-0.5 text-sm sm:text-base font-black tabular-nums",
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
                Kinh tế Điểm &amp; 6 Ô Vòng quay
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

          {/* Bảng gọn 6 ô Vòng quay (tỉ lệ weight & tồn kho) */}
          <div className="space-y-1.5 border-t border-border/70 pt-3">
            <p className="text-[11px] font-black text-muted-foreground">
              Tỉ lệ trúng (Weight) &amp; Tồn kho từng ô:
            </p>
            {prizes.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-muted/25 px-3 py-2 text-xs"
              >
                <span className="font-black text-foreground truncate min-w-[130px] flex-1">
                  {p.emoji} {p.name}
                </span>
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
                            row.id === p.id ? { ...row, weight: w } : row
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
                              row.id === p.id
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
                          row.id === p.id ? { ...row, is_active: checked } : row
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
