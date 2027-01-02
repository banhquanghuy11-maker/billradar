"use client";

import * as React from "react";
import {
  AlertCircle,
  ChevronRight,
  KeyRound,
  Plus,
  RotateCw,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { readClientCache, writeClientCache } from "@/src/lib/client-cache";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GroupDTO } from "@/src/lib/groups";
import { FREE_MAX_OWNED_GROUPS } from "@/src/lib/subscription";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { BillCardListSkeleton } from "@/components/shared/tingvi-skeletons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CreateGroupDialog } from "./create-group-dialog";
import { GroupDetailDialog } from "./group-detail-dialog";
import { GroupIconBadge } from "./group-icon";
import { JoinCodeDialog } from "./join-code-dialog";

const GROUPS_CACHE_KEY = "tingvi:groups:v1";

const AVATAR_TONES = [
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200",
  "bg-sky-100 text-sky-800 dark:bg-sky-500/25 dark:text-sky-200",
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/25 dark:text-indigo-200",
  "bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200",
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function GroupsManager() {
  const { isPro, openUpgradeModal } = usePro();
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [joinOpen, setJoinOpen] = React.useState(false);
  const [selectedGroupId, setSelectedGroupId] = React.useState<string | null>(
    null
  );

  const fetchGroups = React.useCallback(async (silent = false) => {
    if (!silent) setErrorMessage(null);
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[GroupsManager] fetchGroups error:", data);
        if (!silent) {
          setErrorMessage(
            toFriendlyErrorMessage(
              data?.error ?? { status: res.status },
              "Chưa tải được danh sách nhóm, bạn thử lại nhé."
            )
          );
        }
        return;
      }
      const list = (data.groups ?? []) as GroupDTO[];
      setGroups(list);
      writeClientCache(GROUPS_CACHE_KEY, list);

      const params = new URLSearchParams(window.location.search);
      const openId = params.get("open") || params.get("id");
      if (openId && list.some((g) => g.id === openId)) {
        setSelectedGroupId(openId);
        params.delete("open");
        params.delete("id");
        const nextUrl = params.toString()
          ? `${window.location.pathname}?${params.toString()}`
          : window.location.pathname;
        window.history.replaceState({}, "", nextUrl);
      }
    } catch (err) {
      console.error("[GroupsManager] fetchGroups network error:", err);
      if (!silent) {
        setErrorMessage(
          toFriendlyErrorMessage(
            err,
            "Chưa tải được danh sách nhóm, bạn thử lại nhé."
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const cached = readClientCache<GroupDTO[]>(GROUPS_CACHE_KEY);
    if (cached) {
      setGroups(cached);
      setLoading(false);
      void fetchGroups(true);
    } else {
      void fetchGroups(false);
    }
  }, [fetchGroups]);

  function notifyToast(text: string) {
    window.dispatchEvent(new CustomEvent("tingvi:toast", { detail: { text } }));
  }

  const ownedGroupsCount = React.useMemo(
    () => groups.filter((g) => g.my_role === "owner").length,
    [groups]
  );

  const reachedFreeGroupLimit =
    !isPro && ownedGroupsCount >= FREE_MAX_OWNED_GROUPS;

  function handleClickCreate() {
    if (reachedFreeGroupLimit) {
      openUpgradeModal("unlimited_groups");
      return;
    }
    setCreateOpen(true);
  }

  const selectedGroup = React.useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? null,
    [groups, selectedGroupId]
  );

  const showHeaderActions = loading || groups.length > 0;

  return (
    <div className="space-y-4">
      {/* Đầu trang gọn: chỉ hiện nút hành động khi đã có nhóm (tránh lặp với Empty State) */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Nhóm
        </h1>
        {showHeaderActions && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setJoinOpen(true)}
            >
              <KeyRound className="size-3.5 text-slate-600 dark:text-slate-300" />
              <span>Vào bằng mã</span>
            </Button>
            <Button
              type="button"
              size="sm"
              data-tour-id="pro-groups-create"
              onClick={handleClickCreate}
            >
              <Plus className="size-4" />
              <span>Tạo nhóm</span>
              {reachedFreeGroupLimit && <ProCrownBadge size="xs" />}
            </Button>
          </div>
        )}
      </div>

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => void fetchGroups(false)}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
            >
              <RotateCw className="size-3" />
              <span>Thử lại</span>
            </button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <BillCardListSkeleton count={3} />
      ) : groups.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border border-slate-200/70 bg-white px-6 py-10 text-center shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Users className="size-7" strokeWidth={1.8} />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Chưa có nhóm chia tiền
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chia tiền ăn uống, đi chơi hay tiền phòng tự động biết ai trả ai, kèm mã VietQR chuyển khoản 1 chạm.
            </p>
          </div>
          <div className="flex w-full max-w-xs flex-col gap-2 pt-1">
            <Button
              type="button"
              size="default"
              data-tour-id="pro-groups-create"
              onClick={handleClickCreate}
              className="w-full"
            >
              <Plus className="size-4" />
              <span>Tạo nhóm chia tiền</span>
              {reachedFreeGroupLimit && <ProCrownBadge size="xs" />}
            </Button>
            <Button
              type="button"
              size="default"
              variant="outline"
              onClick={() => setJoinOpen(true)}
              className="w-full"
            >
              <KeyRound className="size-4 text-slate-500 dark:text-slate-400" />
              <span>Vào bằng mã mời</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {groups.map((g) => {
            const isFund = g.group_mode === "fund";
            const net = g.my_net_balance ?? 0;
            const pending = g.pending_incoming_settlements_count ?? 0;
            const isLowFund = isFund && g.fund_balance <= g.low_fund_threshold;
            const visibleMembers = (g.members ?? []).slice(0, 4);
            const extraCount = Math.max(0, g.member_count - visibleMembers.length);

            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroupId(g.id)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 text-left shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] transition-all hover:border-emerald-300/80 active:scale-[0.99] cursor-pointer dark:border-white/8 dark:bg-[#131A26] dark:shadow-none dark:hover:border-emerald-500/35"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <GroupIconBadge icon={g.icon} size="md" />
                    {(pending > 0 || isLowFund) && (
                      <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#131A26]">
                        {pending > 0 ? pending : "!"}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                        {g.name}
                      </p>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          isFund
                            ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                            : "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        )}
                      >
                        {isFund ? "Quỹ chung" : "Chia tiền"}
                      </span>
                    </div>

                    {/* Trạng thái số dư rõ ràng */}
                    {isFund ? (
                      <p
                        className={cn(
                          "text-xs sm:text-sm font-semibold tabular-nums",
                          isLowFund
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        Quỹ còn {formatVND(g.fund_balance)}
                        {isLowFund && " · Sắp cạn"}
                      </p>
                    ) : (
                      <p
                        className={cn(
                          "text-xs sm:text-sm font-semibold tabular-nums",
                          net > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : net < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground font-medium"
                        )}
                      >
                        {net > 0
                          ? `Bạn được nhận +${formatVND(net)}`
                          : net < 0
                            ? `Bạn cần trả -${formatVND(Math.abs(net))}`
                            : "Đã sòng phẳng"}
                      </p>
                    )}

                    {/* Avatar chữ cái xếp chồng gọn gàng + số thành viên */}
                    <div className="flex items-center gap-2 pt-0.5">
                      {visibleMembers.length > 0 && (
                        <div className="flex -space-x-1.5">
                          {visibleMembers.map((m, idx) => (
                            <span
                              key={m.participant_id}
                              title={m.full_name}
                              className={cn(
                                "inline-flex size-5.5 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-white dark:ring-[#131A26]",
                                AVATAR_TONES[idx % AVATAR_TONES.length]
                              )}
                            >
                              {getInitials(m.full_name)}
                            </span>
                          ))}
                          {extraCount > 0 && (
                            <span className="inline-flex size-5.5 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-600 ring-2 ring-white dark:bg-slate-800 dark:text-slate-300 dark:ring-[#131A26]">
                              +{extraCount}
                            </span>
                          )}
                        </div>
                      )}
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                        {g.member_count} thành viên
                      </span>
                    </div>
                  </div>
                </div>

                <ChevronRight className="size-4.5 shrink-0 text-slate-400 dark:text-slate-500" />
              </button>
            );
          })}
        </div>
      )}

      <CreateGroupDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onProRequired={() => {
          setCreateOpen(false);
          openUpgradeModal("unlimited_groups");
        }}
        onCreated={(created) => {
          setGroups((prev) => {
            const next = [created, ...prev];
            writeClientCache(GROUPS_CACHE_KEY, next);
            return next;
          });
          setSelectedGroupId(created.id);
          notifyToast(`Đã tạo nhóm "${created.name}" · Mã mời ${created.invite_code}`);
        }}
      />

      <JoinCodeDialog
        open={joinOpen}
        onOpenChange={setJoinOpen}
        onJoined={(joined, already) => {
          setGroups((prev) => {
            const next = prev.some((g) => g.id === joined.id)
              ? prev.map((g) => (g.id === joined.id ? joined : g))
              : [joined, ...prev];
            writeClientCache(GROUPS_CACHE_KEY, next);
            return next;
          });
          setSelectedGroupId(joined.id);
          notifyToast(
            already
              ? `Bạn đã ở trong nhóm "${joined.name}".`
              : `Đã vào nhóm "${joined.name}"!`
          );
        }}
      />

      <GroupDetailDialog
        group={selectedGroup}
        open={Boolean(selectedGroup)}
        onOpenChange={(open) => {
          if (!open) setSelectedGroupId(null);
        }}
        onGroupUpdated={(updated, message) => {
          setGroups((prev) => {
            const next = prev.map((g) => (g.id === updated.id ? updated : g));
            writeClientCache(GROUPS_CACHE_KEY, next);
            return next;
          });
          notifyToast(message);
        }}
        onGroupRemoved={(removedId, message) => {
          setGroups((prev) => {
            const next = prev.filter((g) => g.id !== removedId);
            writeClientCache(GROUPS_CACHE_KEY, next);
            return next;
          });
          setSelectedGroupId(null);
          notifyToast(message);
        }}
      />
    </div>
  );
}
