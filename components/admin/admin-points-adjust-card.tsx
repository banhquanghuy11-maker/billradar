"use client";

import * as React from "react";
import { Coins, History, Loader2, Send } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAdminShortTime, type AdminUserRow } from "./admin-types";

export interface AdminPointAdjustmentRow {
  id: string;
  user_id: string;
  admin_email: string;
  delta_points: number;
  balance_before: number;
  balance_after: number;
  reason: string;
  created_at: string;
  user_email: string;
  user_name: string;
}

interface AdminPointsAdjustCardProps {
  users: AdminUserRow[];
  adjustments: AdminPointAdjustmentRow[];
  onAdjusted: (row: AdminPointAdjustmentRow | null) => void;
  onNotice: (type: "success" | "error", text: string) => void;
}

export function AdminPointsAdjustCard({
  users,
  adjustments,
  onAdjusted,
  onNotice,
}: AdminPointsAdjustCardProps) {
  const [identifier, setIdentifier] = React.useState("");
  const [deltaInput, setDeltaInput] = React.useState("50");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const suggestions = React.useMemo(() => {
    const q = identifier.trim().toLowerCase();
    if (!q || q.includes(" ")) return [];
    return users
      .filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          (u.full_name || "").toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [identifier, users]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const delta = Math.trunc(Number(deltaInput));
    if (!identifier.trim()) {
      onNotice("error", "Nhập email hoặc ID người dùng trước nhé.");
      return;
    }
    if (!Number.isFinite(delta) || delta === 0) {
      onNotice("error", "Nhập số điểm cộng (+) hoặc trừ (-) khác 0.");
      return;
    }
    if (reason.trim().length < 2) {
      onNotice("error", "Nhập lý do ngắn để gửi kèm thông báo cho user.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/points-adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          delta_points: delta,
          reason: reason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Chưa điều chỉnh được điểm.");
        return;
      }
      onNotice("success", json.message || "Đã cập nhật Điểm Ting thành công!");
      setReason("");
      onAdjusted((json.adjustment ?? null) as AdminPointAdjustmentRow | null);
    } catch {
      onNotice("error", "Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3.5">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-300">
            <Coins className="size-4" />
          </span>
          <div>
            <h2 className="text-sm sm:text-base font-black text-foreground">
              Cộng / Trừ Điểm Ting trực tiếp
            </h2>
            <p className="text-[11px] font-bold text-muted-foreground">
              Tự động ghi nhật ký &amp; bắn thông báo chuông + Push tới người dùng
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="space-y-1">
            <Label className="text-xs font-extrabold">Email người dùng</Label>
            <Input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="VD: student@gmail.com"
              className="h-10 text-xs font-bold"
              required
            />
            {suggestions.length > 0 &&
              !suggestions.some(
                (s) => s.email.toLowerCase() === identifier.trim().toLowerCase()
              ) && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setIdentifier(s.email)}
                      className="rounded-full border bg-muted/50 px-2.5 py-0.5 text-[10px] font-extrabold text-foreground hover:bg-muted cursor-pointer"
                    >
                      {s.email} ({s.ting_coins ?? 50}đ)
                    </button>
                  ))}
                </div>
              )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr]">
            <div className="space-y-1">
              <Label className="text-xs font-extrabold">Số điểm (+/-)</Label>
              <Input
                type="number"
                value={deltaInput}
                onChange={(e) => setDeltaInput(e.target.value)}
                placeholder="+50 hoặc -50"
                className="h-10 text-sm font-black tabular-nums"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-extrabold">Lý do gửi user</Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Cảm ơn bạn góp ý báo lỗi"
                maxLength={200}
                className="h-10 text-xs font-bold"
                required
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[50, 100, 200, -50].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setDeltaInput(String(v))}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] font-black cursor-pointer",
                    v > 0
                      ? "border-emerald-200 bg-[#E8FBF3] text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-rose-200 bg-[#FFE4EC] text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
                  )}
                >
                  {v > 0 ? `+${v}` : v}
                </button>
              ))}
            </div>

            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              <span>Xác nhận điều chỉnh</span>
            </Button>
          </div>
        </form>

        {/* Lịch sử 20 lần cộng/trừ gần nhất */}
        <div className="space-y-2 border-t border-border/70 pt-3">
          <p className="flex items-center gap-1.5 text-xs font-black text-foreground">
            <History className="size-3.5 text-sky-500" />
            Lịch sử điều chỉnh gần đây ({adjustments.length})
          </p>
          {adjustments.length === 0 ? (
            <p className="text-xs font-semibold text-muted-foreground">
              Chưa có thao tác cộng/trừ điểm nào.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
              {adjustments.map((row) => {
                const pos = row.delta_points > 0;
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-muted/25 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-black text-foreground">
                        {row.user_email}{" "}
                        <span
                          className={cn(
                            "tabular-nums",
                            pos
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          )}
                        >
                          ({pos ? `+${row.delta_points}` : row.delta_points}đ →{" "}
                          {row.balance_after}đ)
                        </span>
                      </p>
                      <p className="truncate text-[11px] font-semibold text-muted-foreground">
                        {row.reason}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold text-muted-foreground tabular-nums">
                      {formatAdminShortTime(row.created_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
