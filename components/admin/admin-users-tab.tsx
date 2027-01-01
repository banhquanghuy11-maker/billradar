"use client";

import * as React from "react";
import {
  ChevronRight,
  Coins,
  Crown,
  Loader2,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import { UserAvatar } from "@/components/profile/user-avatar";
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
import { formatAdminVnDate, type AdminUserRow } from "./admin-types";

type UserFilter = "all" | "pro" | "free";

interface AdminUsersTabProps {
  users: AdminUserRow[];
  onUserUpdated: (userId: string, patch: Partial<AdminUserRow>) => void;
  onNotice: (type: "success" | "error", text: string) => void;
}

export function AdminUsersTab({
  users,
  onUserUpdated,
  onNotice,
}: AdminUsersTabProps) {
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<UserFilter>("all");
  const [selectedUserId, setSelectedUserId] = React.useState<string | null>(
    null
  );
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [customCoins, setCustomCoins] = React.useState("");

  const counts = React.useMemo(() => {
    const pro = users.filter((u) => u.is_pro).length;
    return { all: users.length, pro, free: users.length - pro };
  }, [users]);

  const filteredUsers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "pro" && !u.is_pro) return false;
      if (filter === "free" && u.is_pro) return false;
      if (q) {
        const hay =
          `${u.full_name ?? ""} ${u.email} ${u.referral_code ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, filter, query]);

  const selectedUser = React.useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  async function runAdjust(
    userId: string,
    payload:
      | { action: "pro_days"; days: number }
      | { action: "pro_revoke" }
      | { action: "add_coins"; delta: number }
      | { action: "set_coins"; value: number }
      | { action: "add_freezes"; delta: number },
    key: string
  ) {
    setBusyAction(key);
    try {
      const res = await fetch(`/api/admin/users/${userId}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Chưa điều chỉnh được tài khoản.");
        return;
      }

      onUserUpdated(userId, {
        is_pro: Boolean(json.is_pro),
        pro_expires_at: json.pro_expires_at ?? null,
        ting_coins:
          typeof json.ting_coins === "number" ? json.ting_coins : undefined,
        streak_freezes:
          typeof json.streak_freezes === "number"
            ? json.streak_freezes
            : undefined,
      });
      onNotice("success", json.message || "Đã cập nhật thành công!");
    } catch {
      onNotice("error", "Lỗi kết nối máy chủ.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Tìm kiếm + Lọc */}
      <div className="space-y-2.5">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: "all", label: "Tất cả", count: counts.all },
              { id: "pro", label: "Đang Pro", count: counts.pro },
              { id: "free", label: "Miễn phí", count: counts.free },
            ] as const
          ).map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-b-3 px-3 text-xs font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                  active
                    ? chip.id === "pro"
                      ? "border-amber-600 border-b-amber-700 bg-amber-500 text-white"
                      : "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                    : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground hover:text-foreground dark:border-b-[#151A24]"
                )}
              >
                <span>{chip.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums leading-none",
                    active ? "bg-white/25 text-white" : "bg-muted text-foreground"
                  )}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, email hoặc mã giới thiệu..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Danh sách người dùng */}
      {filteredUsers.length === 0 ? (
        <Card className="border-2 border-dashed">
          <CardContent className="py-10 text-center text-xs font-bold text-muted-foreground">
            Không tìm thấy thành viên nào khớp bộ lọc.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredUsers.map((user) => (
            <button
              key={user.id}
              type="button"
              onClick={() => {
                setSelectedUserId(user.id);
                setCustomCoins("");
              }}
              className="flex w-full items-center justify-between gap-2.5 rounded-3xl border-2 border-border bg-card p-3 text-left transition-all hover:border-emerald-300 active:scale-[0.99] cursor-pointer dark:hover:border-emerald-700"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <UserAvatar
                  avatarUrl={user.avatar_url}
                  displayName={user.full_name || user.email}
                  seed={user.id}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-black text-foreground">
                      {user.full_name || user.email.split("@")[0]}
                    </p>
                    {user.is_pro && (
                      <Badge className="rounded-full bg-amber-400 text-amber-950 hover:bg-amber-400 text-[10px] font-black gap-0.5">
                        <Crown className="size-2.5" />
                        PRO
                      </Badge>
                    )}
                    {user.is_admin && (
                      <Badge className="rounded-full bg-rose-500 text-white hover:bg-rose-500 text-[10px] font-black">
                        ADMIN
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-xs font-semibold text-muted-foreground">
                    {user.email}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-bold text-muted-foreground tabular-nums">
                    <span>🪙 {user.ting_coins ?? 50}</span>
                    <span>🛡️ {user.streak_freezes ?? 1}</span>
                    <span>📝 {user.transactions_count ?? 0} GD</span>
                    <span>👥 {user.referrals_count ?? 0} mời</span>
                  </div>
                </div>
              </div>

              <ChevronRight className="size-4.5 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}

      {/* Drawer/Modal chi tiết người dùng + Bộ nút thao tác nhanh cho Admin */}
      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) setSelectedUserId(null);
        }}
      >
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
          {selectedUser && (
            <>
              <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-6 md:pt-5">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2.5 text-base font-black">
                    <UserAvatar
                      avatarUrl={selectedUser.avatar_url}
                      displayName={selectedUser.full_name || selectedUser.email}
                      seed={selectedUser.id}
                      size="md"
                    />
                    <div className="min-w-0 text-left">
                      <p className="truncate text-base font-black">
                        {selectedUser.full_name || selectedUser.email}
                      </p>
                      <p className="truncate text-xs font-semibold text-muted-foreground">
                        {selectedUser.email}
                      </p>
                    </div>
                  </DialogTitle>
                </DialogHeader>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 pb-6 md:px-6">
                {/* Thông số tổng quan của user */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Trạng thái gói
                    </p>
                    <p className="mt-0.5 text-xs font-black text-foreground">
                      {selectedUser.is_pro
                        ? `👑 Pro (${formatProExpiryDateVn(selectedUser.pro_expires_at)})`
                        : "Miễn phí"}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Ngày tham gia
                    </p>
                    <p className="mt-0.5 text-xs font-black text-foreground">
                      {formatAdminVnDate(selectedUser.created_at)}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Điểm Ting &amp; Khiên
                    </p>
                    <p className="mt-0.5 text-xs font-black text-foreground tabular-nums">
                      🪙 {selectedUser.ting_coins ?? 50} · 🛡️{" "}
                      {selectedUser.streak_freezes ?? 1}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Giao dịch đã ghi
                    </p>
                    <p className="mt-0.5 text-xs font-black text-foreground tabular-nums">
                      {selectedUser.transactions_count ?? 0} giao dịch
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Bạn đã mời
                    </p>
                    <p className="mt-0.5 text-xs font-black text-foreground tabular-nums">
                      {selectedUser.referrals_count ?? 0} người
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-border bg-muted/35 p-2.5">
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Mã giới thiệu
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-black text-foreground">
                      {selectedUser.referral_code || "—"}
                    </p>
                  </div>
                </div>

                {/* 1. Cộng / Tặng ngày Pro */}
                <div className="space-y-2 rounded-2xl border-2 border-amber-200/80 bg-[#FEF3C7]/35 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
                  <p className="flex items-center gap-1.5 text-xs font-black text-amber-900 dark:text-amber-200">
                    <Crown className="size-4 text-amber-500" />
                    👑 Cộng / Tặng ngày TingVí Pro
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { days: 7, label: "+7 ngày" },
                      { days: 30, label: "+30 ngày" },
                      { days: 365, label: "+365 ngày" },
                      { days: 36500, label: "Trọn đời" },
                    ].map((opt) => (
                      <Button
                        key={opt.days}
                        type="button"
                        size="xs"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          void runAdjust(
                            selectedUser.id,
                            { action: "pro_days", days: opt.days },
                            `pro-${opt.days}`
                          )
                        }
                      >
                        {busyAction === `pro-${opt.days}` && (
                          <Loader2 className="size-3 animate-spin" />
                        )}
                        {opt.label}
                      </Button>
                    ))}
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={Boolean(busyAction)}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Hủy gói Pro của ${selectedUser.email}?`
                          )
                        ) {
                          void runAdjust(
                            selectedUser.id,
                            { action: "pro_revoke" },
                            "pro-revoke"
                          );
                        }
                      }}
                      className="text-rose-600 dark:text-rose-400"
                    >
                      Hủy Pro
                    </Button>
                  </div>
                </div>

                {/* 2. Tặng / Chỉnh Điểm Ting */}
                <div className="space-y-2 rounded-2xl border-2 border-emerald-200/80 bg-[#E8FBF3]/40 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                  <p className="flex items-center gap-1.5 text-xs font-black text-emerald-900 dark:text-emerald-200">
                    <Coins className="size-4 text-emerald-600 dark:text-emerald-400" />
                    ✨ Tặng / Chỉnh Điểm Ting (hiện có {selectedUser.ting_coins ?? 50} điểm)
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      disabled={Boolean(busyAction)}
                      onClick={() =>
                        void runAdjust(
                          selectedUser.id,
                          { action: "add_coins", delta: 50 },
                          "coins-50"
                        )
                      }
                    >
                      +50 điểm
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      disabled={Boolean(busyAction)}
                      onClick={() =>
                        void runAdjust(
                          selectedUser.id,
                          { action: "add_coins", delta: 200 },
                          "coins-200"
                        )
                      }
                    >
                      +200 điểm
                    </Button>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={customCoins}
                        onChange={(e) => setCustomCoins(e.target.value)}
                        placeholder="Số khác"
                        className="h-8 w-24 text-xs"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={Boolean(busyAction) || !customCoins.trim()}
                        onClick={() => {
                          const val = Math.trunc(Number(customCoins));
                          if (!Number.isFinite(val) || val === 0) return;
                          void runAdjust(
                            selectedUser.id,
                            { action: "add_coins", delta: val },
                            "coins-custom"
                          );
                          setCustomCoins("");
                        }}
                      >
                        Cộng
                      </Button>
                    </div>
                  </div>
                </div>

                {/* 3. Tặng Khiên giữ chuỗi */}
                <div className="space-y-2 rounded-2xl border-2 border-sky-200/80 bg-[#E0F2FE]/40 p-3 dark:border-sky-900/60 dark:bg-sky-950/20">
                  <p className="flex items-center gap-1.5 text-xs font-black text-sky-900 dark:text-sky-200">
                    <Shield className="size-4 text-sky-500" />
                    🛡️ Tặng Khiên giữ chuỗi (hiện có{" "}
                    {selectedUser.streak_freezes ?? 1} khiên)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 5].map((delta) => (
                      <Button
                        key={delta}
                        type="button"
                        size="xs"
                        variant="secondary"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          void runAdjust(
                            selectedUser.id,
                            { action: "add_freezes", delta },
                            `freeze-${delta}`
                          )
                        }
                      >
                        {busyAction === `freeze-${delta}` && (
                          <Loader2 className="size-3 animate-spin" />
                        )}
                        +{delta} Khiên
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px] font-bold text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" />
                    Hóa đơn định kỳ đang bật: {selectedUser.active_items_count}
                  </span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
