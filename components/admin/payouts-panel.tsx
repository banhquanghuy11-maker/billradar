"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Gift,
  Landmark,
  Loader2,
  Save,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { buildVietQRUrl, formatVND } from "@/src/lib/billing-date";
import type { WheelPrizeDTO } from "@/src/lib/lucky-wheel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatAdminShortTime } from "./admin-types";

interface AdminPayoutRequestRow {
  id: string;
  user_id: string;
  spin_id: string;
  prize_code: string;
  prize_name: string;
  payout_type: "bank" | "phone_card";
  amount: number;
  bank_bin: string | null;
  bank_name: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
  phone_number: string | null;
  telco: string | null;
  status: "pending" | "completed" | "rejected";
  admin_note: string | null;
  points_refunded: boolean;
  processed_at: string | null;
  created_at: string;
  user_email: string;
  user_name: string;
  trust_active_days: number;
  trust_total_transactions: number;
  trust_current_streak: number;
}

interface PayoutsPanelProps {
  onNotice: (type: "success" | "error", text: string) => void;
  onPendingCountChange?: (count: number) => void;
}

export function PayoutsPanel({
  onNotice,
  onPendingCountChange,
}: PayoutsPanelProps) {
  const [payouts, setPayouts] = React.useState<AdminPayoutRequestRow[]>([]);
  const [prizes, setPrizes] = React.useState<WheelPrizeDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<"pending" | "all">("pending");
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [refundById, setRefundById] = React.useState<Record<string, boolean>>(
    {}
  );
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [busyPrizeId, setBusyPrizeId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/payouts", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Không tải được danh sách trả thưởng.");
        return;
      }
      const list = (json.payout_requests ?? []) as AdminPayoutRequestRow[];
      setPayouts(list);
      setPrizes((json.wheel_prizes ?? []) as WheelPrizeDTO[]);
      onPendingCountChange?.(Number(json.pending_count ?? 0));
    } catch {
      onNotice("error", "Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [onNotice, onPendingCountChange]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function copyText(text: string, key: string) {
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
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

  async function handleProcess(
    req: AdminPayoutRequestRow,
    decision: "completed" | "rejected"
  ) {
    setBusyId(req.id);
    try {
      const res = await fetch("/api/admin/payouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "process_payout",
          id: req.id,
          decision,
          admin_note: notesById[req.id] ?? "",
          refund_points: decision === "rejected" ? Boolean(refundById[req.id]) : false,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Chưa xử lý được yêu cầu.");
        return;
      }
      onNotice("success", json.message || "Đã xử lý yêu cầu trả thưởng!");
      await loadData();
    } catch {
      onNotice("error", "Lỗi kết nối khi xử lý yêu cầu.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSavePrize(prize: WheelPrizeDTO) {
    setBusyPrizeId(prize.id);
    try {
      const res = await fetch("/api/admin/payouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "update_prize",
          prize_id: prize.id,
          prize_code: prize.code,
          remaining_stock: prize.remaining_stock,
          monthly_limit: prize.monthly_limit,
          min_active_days: prize.min_active_days,
          is_active: prize.is_active,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Không lưu được cài đặt vòng quay.");
        return;
      }
      onNotice("success", json.message || `Đã lưu ô "${prize.name}"!`);
      await loadData();
    } finally {
      setBusyPrizeId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-44 w-full rounded-3xl" />
        <Skeleton className="h-44 w-full rounded-3xl" />
      </div>
    );
  }

  const pendingList = payouts.filter((p) => p.status === "pending");
  const displayed = filter === "pending" ? pendingList : payouts;

  return (
    <div className="space-y-4">
      {/* Bộ lọc nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border-2 border-border bg-muted/45 p-1">
          <button
            type="button"
            onClick={() => setFilter("pending")}
            className={cn(
              "min-h-8 rounded-xl px-3 text-xs font-black transition-all cursor-pointer",
              filter === "pending"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground"
            )}
          >
            Chờ xử lý ({pendingList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "min-h-8 rounded-xl px-3 text-xs font-black transition-all cursor-pointer",
              filter === "all"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground"
            )}
          >
            Tất cả ({payouts.length})
          </button>
        </div>
      </div>

      {/* DANH SÁCH YÊU CẦU TRẢ THƯỞNG */}
      {displayed.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-1">
            <p className="text-sm font-black text-foreground">
              {filter === "pending"
                ? "Không có đơn trả thưởng nào đang chờ duyệt"
                : "Chưa có yêu cầu trả thưởng nào."}
            </p>
            <p className="text-xs font-semibold text-muted-foreground">
              Khi người dùng trúng hoặc đổi Lì xì 20.000đ và gửi thông tin chuyển khoản sẽ hiện ngay tại đây.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {displayed.map((req) => {
            const isBank = req.payout_type === "bank";
            const isPending = req.status === "pending";
            const busy = busyId === req.id;

            const qrUrl =
              isBank && req.bank_bin && req.bank_account_no
                ? buildVietQRUrl({
                    bankBin: req.bank_bin,
                    bankAccountNo: req.bank_account_no,
                    bankAccountName: req.bank_account_name || "",
                    amount: req.amount,
                    note: "TingVi li xi 20K",
                  })
                : null;

            return (
              <Card
                key={req.id}
                className={cn(
                  isPending
                    ? "border-amber-300 dark:border-amber-800"
                    : "border-border opacity-90"
                )}
              >
                <CardContent className="p-4 space-y-3">
                  {/* Dòng đầu: User + Quà + Trạng thái */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-foreground">
                          {req.user_name}
                        </span>
                        <Badge
                          className={cn(
                            "rounded-full text-[10px] font-black",
                            req.status === "completed"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                              : req.status === "rejected"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
                                : "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
                          )}
                        >
                          {req.status === "completed"
                            ? "Đã trao thưởng"
                            : req.status === "rejected"
                              ? "Đã từ chối"
                              : "Chờ duyệt"}
                        </Badge>
                      </div>
                      <p className="truncate text-xs font-bold text-muted-foreground">
                        {req.user_email} · {formatAdminShortTime(req.created_at)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatVND(req.amount)}
                      </p>
                      <p className="text-[11px] font-extrabold text-foreground">
                        {req.prize_name}
                      </p>
                    </div>
                  </div>

                  {/* Chỉ số độ tin cậy chống clone */}
                  <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-muted/35 px-3 py-2 text-[11px] font-extrabold">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="size-3.5" />
                      Độ tin cậy:
                    </span>
                    <span className="rounded-full bg-card px-2 py-0.5 tabular-nums">
                      {req.trust_active_days} ngày ghi
                    </span>
                    <span className="rounded-full bg-card px-2 py-0.5 tabular-nums">
                      {req.trust_total_transactions} giao dịch
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5 text-rose-600 dark:text-rose-400 tabular-nums">
                      <Flame className="size-3" />
                      {req.trust_current_streak} chuỗi
                    </span>
                  </div>

                  {/* Thông tin chuyển khoản + VietQR tại chỗ HOẶC SĐT + Nhà mạng */}
                  {isBank ? (
                    <div className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-200/80 bg-[#E8FBF3]/35 p-3 sm:flex-row sm:items-center dark:border-emerald-900/60 dark:bg-emerald-950/20">
                      {qrUrl && (
                        <div className="mx-auto shrink-0 rounded-2xl border-2 border-white bg-white p-1.5 shadow-xs sm:mx-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={qrUrl}
                            alt={`VietQR trả thưởng ${req.user_name}`}
                            className="size-36 object-contain rounded-xl"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                        <p className="inline-flex items-center gap-1.5 font-black text-emerald-800 dark:text-emerald-200">
                          <Landmark className="size-3.5" />
                          {req.bank_name || req.bank_bin}
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="font-mono text-base font-black text-foreground">
                            {req.bank_account_no}
                          </code>
                          {req.bank_account_no && (
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(req.bank_account_no!, `acc-${req.id}`)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border bg-card px-2 py-0.5 text-[10px] font-black cursor-pointer"
                            >
                              {copiedKey === `acc-${req.id}` ? (
                                <Check className="size-3 text-emerald-500" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                              Copy STK
                            </button>
                          )}
                        </div>
                        <p className="font-extrabold uppercase text-foreground">
                          {req.bank_account_name}
                        </p>
                        <p className="text-[11px] font-semibold text-muted-foreground">
                          Nội dung gợi ý: <strong>TingVi li xi 20K</strong>
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-pink-200/80 bg-[#FFE4EC]/40 p-3.5 dark:border-pink-900/60 dark:bg-pink-950/20">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Smartphone className="size-4 text-rose-500" />
                          <Badge className="rounded-full bg-rose-500 text-white text-[10px] font-black">
                            {req.telco || "Nhà mạng"}
                          </Badge>
                        </div>
                        <p className="font-mono text-xl font-black tracking-wide text-foreground">
                          {req.phone_number}
                        </p>
                      </div>
                      {req.phone_number && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void copyText(req.phone_number!, `phone-${req.id}`)
                          }
                        >
                          {copiedKey === `phone-${req.id}` ? (
                            <Check className="size-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          {copiedKey === `phone-${req.id}` ? "Đã chép" : "Copy SĐT"}
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Hành động Admin nếu đang pending */}
                  {isPending ? (
                    <div className="space-y-2.5 pt-1">
                      <Input
                        value={notesById[req.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [req.id]: e.target.value,
                          }))
                        }
                        placeholder="Ghi chú / Mã giao dịch chuyển khoản gửi khách (tùy chọn)..."
                        className="h-10 text-xs font-bold"
                      />

                      <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(refundById[req.id])}
                          onChange={(e) =>
                            setRefundById((prev) => ({
                              ...prev,
                              [req.id]: e.target.checked,
                            }))
                          }
                          className="size-4 accent-emerald-600 rounded"
                        />
                        <span>Hoàn lại +50 Điểm Ting nếu bấm Từ chối</span>
                      </label>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleProcess(req, "completed")}
                          className="w-full"
                        >
                          {busy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-4" />
                          )}
                          Hoàn tất trao thưởng
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void handleProcess(req, "rejected")}
                          className="w-full text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                        >
                          <XCircle className="size-4" />
                          Từ chối
                        </Button>
                      </div>
                    </div>
                  ) : (
                    req.admin_note && (
                      <p className="text-xs font-bold text-muted-foreground">
                        Ghi chú Admin: <strong className="text-foreground">{req.admin_note}</strong>
                        {req.points_refunded && " (Đã hoàn 50 điểm)"}
                      </p>
                    )
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* KHUNG QUẢN LÝ KHO SUẤT QUÀ & BẬT/TẮT CÁC Ô VÒNG QUAY */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/70 dark:text-amber-300">
              <Gift className="size-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black text-foreground">
                Kho quà &amp; Bật tắt ô Vòng quay ({prizes.length})
              </h2>
              <p className="text-[11px] font-bold text-muted-foreground">
                Chỉnh suất còn lại, định mức tháng &amp; số ngày hoạt động tối thiểu ngay tại đây
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {prizes.map((p) => {
              const saving = busyPrizeId === p.id;
              const isLimited = p.monthly_limit !== null;
              return (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 rounded-2xl border-2 border-border bg-muted/25 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-xl text-lg text-white"
                      style={{ backgroundColor: p.color }}
                    >
                      {p.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs sm:text-sm font-black text-foreground">
                        {p.name}
                      </p>
                      <p className="text-[11px] font-bold text-muted-foreground">
                        Trọng số: {p.weight} · Min ngày: {p.min_active_days}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isLimited && (
                      <div className="flex items-center gap-1.5 text-xs font-extrabold">
                        <span className="text-muted-foreground">Còn:</span>
                        <Input
                          type="number"
                          min={0}
                          max={999}
                          value={p.remaining_stock ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                            setPrizes((prev) =>
                              prev.map((row) =>
                                row.id === p.id
                                  ? { ...row, remaining_stock: val }
                                  : row
                              )
                            );
                          }}
                          className="h-8 w-16 text-center text-xs font-black tabular-nums"
                        />
                        <span className="text-muted-foreground">/</span>
                        <Input
                          type="number"
                          min={0}
                          max={999}
                          value={p.monthly_limit ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                            setPrizes((prev) =>
                              prev.map((row) =>
                                row.id === p.id
                                  ? { ...row, monthly_limit: val }
                                  : row
                              )
                            );
                          }}
                          className="h-8 w-16 text-center text-xs font-black tabular-nums"
                        />
                      </div>
                    )}

                    <Switch
                      checked={p.is_active}
                      onCheckedChange={(checked) =>
                        setPrizes((prev) =>
                          prev.map((row) =>
                            row.id === p.id
                              ? { ...row, is_active: checked }
                              : row
                          )
                        )
                      }
                    />

                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void handleSavePrize(p)}
                    >
                      {saving ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Save className="size-3.5" />
                      )}
                      Lưu
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
