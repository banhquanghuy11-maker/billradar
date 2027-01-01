"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Loader2,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { formatVoucherSummaryLabel } from "@/src/lib/pro-voucher";
import type { ProVoucherDiscountType } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export interface AdminVoucherRow {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  max_uses: number | null;
  used_count: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

const VOUCHER_TYPE_OPTIONS: Array<{
  value: ProVoucherDiscountType;
  label: string;
  placeholder: string;
}> = [
  { value: "percent", label: "Giảm %", placeholder: "VD: 50" },
  { value: "fixed", label: "Giảm tiền", placeholder: "VD: 20000" },
  { value: "free_days", label: "Tặng ngày Pro", placeholder: "VD: 7" },
];

interface AdminVouchersCardProps {
  vouchers: AdminVoucherRow[];
  onVouchersChanged: (next: AdminVoucherRow[]) => void;
  onNotice: (type: "success" | "error", text: string) => void;
}

export function AdminVouchersCard({
  vouchers,
  onVouchersChanged,
  onNotice,
}: AdminVouchersCardProps) {
  const [formOpen, setFormOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [discountType, setDiscountType] =
    React.useState<ProVoucherDiscountType>("percent");
  const [discountValue, setDiscountValue] = React.useState("50");
  const [maxUses, setMaxUses] = React.useState("100");
  const [expiresAt, setExpiresAt] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  async function handleCopyCode(voucher: AdminVoucherRow) {
    try {
      await navigator.clipboard.writeText(voucher.code);
    } catch {
      const el = document.createElement("textarea");
      el.value = voucher.code;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopiedId(voucher.id);
    onNotice("success", `Đã sao chép mã ${voucher.code}`);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === voucher.id ? null : prev));
    }, 1800);
  }

  async function handleCreateVoucher(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      onNotice("error", "Nhập tên mã ưu đãi nhé!");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: trimmed,
          discount_type: discountType,
          discount_value: Number(discountValue),
          max_uses: maxUses.trim() ? Number(maxUses) : 100,
          expires_at: expiresAt.trim() ? `${expiresAt.trim()}T23:59:59+07:00` : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.voucher) {
        onNotice("error", json.error || "Không tạo được mã ưu đãi.");
        return;
      }

      onVouchersChanged([json.voucher as AdminVoucherRow, ...vouchers]);
      setCode("");
      setExpiresAt("");
      setFormOpen(false);
      onNotice("success", `Đã tạo mã ưu đãi ${json.voucher.code}!`);
    } catch {
      onNotice("error", "Lỗi kết nối khi tạo mã ưu đãi.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(voucher: AdminVoucherRow, nextActive: boolean) {
    setBusyId(voucher.id);
    try {
      const res = await fetch(`/api/admin/vouchers/${voucher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Không cập nhật được trạng thái mã.");
        return;
      }

      onVouchersChanged(
        vouchers.map((v) =>
          v.id === voucher.id ? { ...v, is_active: nextActive } : v
        )
      );
      onNotice(
        "success",
        nextActive
          ? `Đã bật mã ${voucher.code}`
          : `Đã tạm tắt mã ${voucher.code}`
      );
    } catch {
      onNotice("error", "Lỗi mạng khi cập nhật mã.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteVoucher(voucher: AdminVoucherRow) {
    setBusyId(voucher.id);
    try {
      const res = await fetch(`/api/admin/vouchers/${voucher.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Không xóa được mã.");
        return;
      }
      onVouchersChanged(vouchers.filter((v) => v.id !== voucher.id));
      onNotice("success", `Đã xóa mã ${voucher.code}`);
    } catch {
      onNotice("error", "Lỗi mạng khi xóa mã.");
    } finally {
      setBusyId(null);
    }
  }

  const activeTypeMeta =
    VOUCHER_TYPE_OPTIONS.find((t) => t.value === discountType) ??
    VOUCHER_TYPE_OPTIONS[0];

  return (
    <div className="rounded-2xl border-2 border-amber-200/90 bg-card p-3.5 sm:p-4 space-y-3 dark:border-amber-900/70">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/70 dark:text-amber-300">
            <Tag className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-black text-foreground">
              Mã ưu đãi Pro ({vouchers.length})
            </h2>
          </div>
        </div>

        <Button
          type="button"
          size="xs"
          variant={formOpen ? "outline" : "accent"}
          onClick={() => setFormOpen((v) => !v)}
          className="shrink-0"
        >
          <Plus className={cn("size-3.5 transition-transform", formOpen && "rotate-45")} />
          <span>{formOpen ? "Đóng" : "Tạo mã"}</span>
        </Button>
      </div>

      {/* Form mini 1 chạm tạo mã mới */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleCreateVoucher(e)}
          className="space-y-2.5 rounded-2xl border-2 border-dashed border-amber-300 bg-[#FEF3C7]/35 p-3 dark:border-amber-800 dark:bg-amber-950/25"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Tên mã (VD: TINGVI50)"
              maxLength={32}
              className="h-10 bg-card font-extrabold uppercase tracking-wider text-base md:text-sm"
              required
            />

            <div className="grid grid-cols-3 gap-1">
              {VOUCHER_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setDiscountType(opt.value);
                    if (opt.value === "percent") setDiscountValue("50");
                    else if (opt.value === "fixed") setDiscountValue("20000");
                    else setDiscountValue("7");
                  }}
                  className={cn(
                    "min-h-10 rounded-xl border-2 px-1.5 text-[11px] font-black transition-colors cursor-pointer",
                    discountType === opt.value
                      ? "border-amber-500 bg-amber-500 text-white"
                      : "border-border bg-card text-muted-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={activeTypeMeta.placeholder}
              className="h-10 bg-card font-extrabold tabular-nums text-base md:text-sm"
              required
            />
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Số lượt tối đa"
              className="h-10 bg-card font-extrabold tabular-nums text-base md:text-sm"
            />
            <Input
              type="date"
              aria-label="Ngày hết hạn (tùy chọn)"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="h-10 bg-card font-bold text-sm"
            />
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={creating}
            className="w-full"
          >
            {creating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            <span>Tạo mã ưu đãi ngay</span>
          </Button>
        </form>
      )}

      {/* Danh sách mã ưu đãi đang có */}
      {vouchers.length === 0 ? (
        <p className="py-3 text-center text-xs font-bold text-muted-foreground">
          Chưa có mã ưu đãi nào. Bấm &ldquo;Tạo mã&rdquo; để thêm nhanh nhé!
        </p>
      ) : (
        <div className="space-y-2">
          {vouchers.map((v) => {
            const busy = busyId === v.id;
            const summary = formatVoucherSummaryLabel(
              v.discount_type,
              Number(v.discount_value)
            );
            return (
              <div
                key={v.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2.5 transition-opacity",
                  v.is_active
                    ? "border-border bg-muted/25"
                    : "border-border/60 bg-muted/15 opacity-60"
                )}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <code className="rounded-lg bg-card px-2 py-0.5 font-mono text-xs font-black tracking-wider text-foreground border">
                      {v.code}
                    </code>
                    <span className="rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      {summary}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                      Đã dùng: {v.used_count}
                      {v.max_uses !== null ? ` / ${v.max_uses}` : " / ∞"} lượt
                      {v.expires_at
                        ? ` · HSD ${new Intl.DateTimeFormat("vi-VN", {
                            timeZone: "Asia/Ho_Chi_Minh",
                            day: "2-digit",
                            month: "2-digit",
                            year: "2-digit",
                          }).format(new Date(v.expires_at))}`
                        : ""}
                    </p>
                    {v.max_uses !== null && v.max_uses > 0 && (
                      <div className="h-1.5 w-36 max-w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((v.used_count / v.max_uses) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(v)}
                    aria-label={`Sao chép mã ${v.code}`}
                    className="inline-flex size-8 items-center justify-center rounded-xl border bg-card text-foreground active:scale-95 cursor-pointer"
                  >
                    {copiedId === v.id ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </button>

                  <Switch
                    checked={v.is_active}
                    disabled={busy}
                    aria-label={`Bật/tắt mã ${v.code}`}
                    onCheckedChange={(checked) =>
                      void handleToggleActive(v, checked)
                    }
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteVoucher(v)}
                    aria-label={`Xóa mã ${v.code}`}
                    className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 active:scale-95 disabled:opacity-40 cursor-pointer dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
