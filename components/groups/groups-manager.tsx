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
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { FREE_MAX_OWNED_GROUPS } from "@/src/lib/subscription";
import { TingViEmptyIllustration } from "@/components/brand/tingvi-illustrations";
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

  return (
    <div className="space-y-4">
      {/* Đầu trang gọn 2 nút: + Tạo nhóm | Vào bằng mã */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-black tracking-tight text-foreground">
          Nhóm
        </h1>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setJoinOpen(true)}
          >
            <KeyRound className="size-3.5 text-rose-500" />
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
      </div>

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => void fetchGroups(false)}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-black text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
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
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-border bg-card/70 px-4 py-8 text-center">
          <TingViEmptyIllustration variant="group" className="h-24 w-40" />
          <div className="space-y-1 max-w-xs">
            <h2 className="text-base font-black text-foreground">
              Chưa có nhóm chia tiền
            </h2>
            <p className="text-xs font-medium leading-relaxed text-muted-foreground">
              Chia tiền ăn uống, đi chơi hay tiền phòng tự động biết ai trả ai, có sẵn mã QR chuyển khoản.
            </p>
          </div>
          <div className="flex w-full max-w-xs flex-col gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={handleClickCreate}
              className="w-full rounded-xl font-bold"
            >
              <Plus className="size-4" />
              <span>Tạo nhóm chia tiền đầu tiên</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setJoinOpen(true)}
              className="w-full rounded-xl font-bold"
            >
              <KeyRound className="size-3.5" />
              <span>Vào nhóm bằng mã mời</span>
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

            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroupId(g.id)}
                className="flex w-full items-center justify-between gap-3 rounded-3xl border-2 border-border border-b-4 bg-card p-3.5 text-left transition-all hover:border-emerald-300 active:border-b-2 active:translate-y-0.5 cursor-pointer dark:hover:border-emerald-800"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <GroupIconBadge icon={g.icon} size="md" />
                    {(pending > 0 || isLowFund) && (
                      <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white ring-2 ring-card">
                        {pending > 0 ? pending : "!"}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm sm:text-base font-black text-foreground">
                        {g.name}
                      </p>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black",
                          isFund
                            ? "bg-[#FEF3C7] text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
                            : "bg-[#E0F2FE] text-sky-900 dark:bg-sky-950/70 dark:text-sky-200"
                        )}
                      >
                        {isFund ? "Quỹ chung" : "Chia tiền"}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-muted-foreground tabular-nums">
                        <Users className="size-3" />
                        {g.member_count}
                      </span>
                    </div>

                    {/* Đúng 1 dòng trạng thái nổi bật duy nhất */}
                    {isFund ? (
                      <p
                        className={cn(
                          "text-xs sm:text-sm font-black tabular-nums",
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
                          "text-xs sm:text-sm font-black tabular-nums",
                          net > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : net < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground font-bold"
                        )}
                      >
                        {net > 0
                          ? `Bạn đang dư +${formatShortCompactVnd(net)}`
                          : net < 0
                            ? `Bạn cần trả -${formatShortCompactVnd(Math.abs(net))}`
                            : "Đã sòng phẳng"}
                      </p>
                    )}
                  </div>
                </div>

                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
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
