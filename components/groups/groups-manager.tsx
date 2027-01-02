"use client";

import * as React from "react";
import {
  AlertCircle,
  ChevronRight,
  KeyRound,
  Plus,
  RotateCw,
  Sparkles,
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
        <div className="tactile-card mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-10 text-center">
          {/* Cụm icon Lucide tròn nổi 3D dễ thương */}
          <div className="relative flex items-center justify-center">
            <div className="flex size-16 items-center justify-center rounded-full border-2 border-[#047857] border-b-4 bg-[#10B981] text-white shadow-sm">
              <Users className="size-8" strokeWidth={2.2} />
            </div>
            <span className="absolute -right-1.5 -top-1 flex size-7 items-center justify-center rounded-full border-2 border-[#D99B00] border-b-[3px] bg-[#FFC800] text-amber-950">
              <Sparkles className="size-3.5" strokeWidth={2.5} />
            </span>
          </div>

          <div className="space-y-1.5 max-w-xs">
            <h2 className="text-base font-black tracking-tight text-foreground">
              Chưa có nhóm chia tiền
            </h2>
            <p className="text-xs font-semibold leading-relaxed text-muted-foreground">
              Chia tiền ăn uống, đi chơi hay tiền phòng tự động biết ai trả ai, kèm mã VietQR chuyển khoản 1 chạm.
            </p>
          </div>
          <div className="flex w-full max-w-xs flex-col gap-2.5 pt-1">
            <button
              type="button"
              data-tour-id="pro-groups-create"
              onClick={handleClickCreate}
              className="tactile-btn inline-flex h-11 w-full items-center justify-center gap-1.5 border-[#047857] bg-[#10B981] px-4 text-sm font-black text-white hover:bg-[#059669] cursor-pointer"
            >
              <Plus className="size-4.5 stroke-[2.6]" />
              <span>Tạo nhóm chia tiền</span>
              {reachedFreeGroupLimit && <ProCrownBadge size="xs" />}
            </button>
            <button
              type="button"
              onClick={() => setJoinOpen(true)}
              className="tactile-btn inline-flex h-11 w-full items-center justify-center gap-1.5 border-slate-200 bg-card px-4 text-sm font-extrabold text-foreground hover:bg-slate-50 cursor-pointer dark:border-[#2A3E48] dark:hover:bg-[#22333D]"
            >
              <KeyRound className="size-4 text-[#1CB0F6]" strokeWidth={2.2} />
              <span>Vào bằng mã mời</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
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
                className="tactile-card flex w-full items-center justify-between gap-3 p-4 text-left transition-all duration-100 hover:border-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer dark:hover:border-emerald-500/70"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <GroupIconBadge icon={g.icon} size="md" />
                    {(pending > 0 || isLowFund) && (
                      <span className="absolute -right-1 -top-1 flex size-4.5 items-center justify-center rounded-full bg-[#FF4B4B] text-[9px] font-black text-white ring-2 ring-card">
                        {pending > 0 ? pending : "!"}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm sm:text-[15px] font-black text-foreground">
                        {g.name}
                      </p>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black",
                          isFund
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                            : "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                        )}
                      >
                        {isFund ? "Quỹ chung" : "Chia tiền"}
                      </span>
                    </div>

                    {/* Huy hiệu rõ ai nhận / ai trả */}
                    <div>
                      {isFund ? (
                        <span
                          className={cn(
                            "inline-flex items-center rounded-xl px-2.5 py-1 text-xs font-black tabular-nums",
                            isLowFund
                              ? "bg-rose-50 text-[#FF4B4B] dark:bg-rose-500/15"
                              : "bg-emerald-50 text-[#047857] dark:bg-emerald-500/15 dark:text-emerald-300"
                          )}
                        >
                          Quỹ còn {formatVND(g.fund_balance)}
                          {isLowFund && " · Sắp cạn"}
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "inline-flex items-center rounded-xl px-2.5 py-1 text-xs font-black tabular-nums",
                            net > 0
                              ? "bg-emerald-50 text-[#047857] dark:bg-emerald-500/15 dark:text-emerald-300"
                              : net < 0
                                ? "bg-rose-50 text-[#FF4B4B] dark:bg-rose-500/15 dark:text-rose-300"
                                : "bg-slate-100 text-slate-600 dark:bg-[#243640] dark:text-slate-300"
                          )}
                        >
                          {net > 0
                            ? `Bạn được nhận +${formatVND(net)}`
                            : net < 0
                              ? `Bạn cần trả -${formatVND(Math.abs(net))}`
                              : "Đã sòng phẳng"}
                        </span>
                      )}
                    </div>

                    {/* Avatar chữ cái xếp chồng gọn gàng + số thành viên */}
                    <div className="flex items-center gap-2">
                      {visibleMembers.length > 0 && (
                        <div className="flex -space-x-1.5">
                          {visibleMembers.map((m, idx) => (
                            <span
                              key={m.participant_id}
                              title={m.full_name}
                              className={cn(
                                "inline-flex size-6 items-center justify-center rounded-full text-[9px] font-black ring-2 ring-card",
                                AVATAR_TONES[idx % AVATAR_TONES.length]
                              )}
                            >
                              {getInitials(m.full_name)}
                            </span>
                          ))}
                          {extraCount > 0 && (
                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-[9px] font-black text-slate-600 ring-2 ring-card dark:bg-[#243640] dark:text-slate-300">
                              +{extraCount}
                            </span>
                          )}
                        </div>
                      )}
                      <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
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
