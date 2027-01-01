"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Crown,
  KeyRound,
  Plus,
} from "lucide-react";
import type { GroupDTO } from "@/src/lib/groups";
import { FREE_MAX_OWNED_GROUPS } from "@/src/lib/subscription";
import { TingViEmptyIllustration } from "@/components/brand/tingvi-illustrations";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { BillCardListSkeleton } from "@/components/shared/tingvi-skeletons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CreateGroupDialog } from "./create-group-dialog";
import { GroupDetailDialog } from "./group-detail-dialog";
import { GroupIconBadge, GroupMemberAvatar } from "./group-icon";
import { JoinCodeDialog } from "./join-code-dialog";

export function GroupsManager() {
  const { isPro, openUpgradeModal } = usePro();
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [joinOpen, setJoinOpen] = React.useState(false);
  const [selectedGroupId, setSelectedGroupId] = React.useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const fetchGroups = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Không thể tải danh sách nhóm chung.");
        return;
      }
      const list = (data.groups ?? []) as GroupDTO[];
      setGroups(list);

      // Hỗ trợ mở thẳng nhóm vừa gia nhập qua ?open=<groupId>
      const params = new URLSearchParams(window.location.search);
      const openId = params.get("open");
      if (openId && list.some((g) => g.id === openId)) {
        setSelectedGroupId(openId);
        params.delete("open");
        const nextUrl = params.toString()
          ? `${window.location.pathname}?${params.toString()}`
          : window.location.pathname;
        window.history.replaceState({}, "", nextUrl);
      }
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải nhóm chung.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchGroups();
  }, [fetchGroups]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

  async function handleQuickCopyCode(
    e: React.MouseEvent,
    groupId: string,
    code: string
  ) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(groupId);
      showToast(`Đã sao chép mã mời ${code}!`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === groupId ? null : prev));
      }, 2000);
    } catch {
      // Bỏ qua
    }
  }

  const ownedGroupsCount = React.useMemo(
    () => groups.filter((g) => g.my_role === "owner").length,
    [groups]
  );

  const reachedFreeGroupLimit =
    !isPro && ownedGroupsCount >= FREE_MAX_OWNED_GROUPS;

  function handleClickCreateGroup() {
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
    <div className="space-y-5">
      {/* Header + 2 nút nổi khối chính */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <TingViMascot variant="piggy" animated className="size-12 shrink-0" />
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Nhóm chung
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <Button
            type="button"
            onClick={handleClickCreateGroup}
            className="w-full sm:w-auto"
          >
            <Plus className="size-4" />
            <span>Tạo nhóm mới</span>
            {reachedFreeGroupLimit && <ProCrownBadge size="xs" />}
          </Button>
          <Button
            type="button"
            variant="accent"
            onClick={() => setJoinOpen(true)}
            className="w-full sm:w-auto"
          >
            <KeyRound className="size-4" />
            <span>Nhập mã gia nhập</span>
          </Button>
        </div>
      </div>

      {toastMessage && (
        <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription className="font-bold">
            {toastMessage}
          </AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* Danh sách nhóm đang tham gia */}
      {loading ? (
        <BillCardListSkeleton count={3} />
      ) : groups.length === 0 ? (
        <Card className="border-dashed border-pink-200/80 dark:border-pink-900/60">
          <CardContent className="flex flex-col items-center gap-3.5 py-9 px-4 text-center">
            <TingViEmptyIllustration variant="group" className="h-28 w-44" />
            <div className="space-y-1 max-w-sm">
              <h2 className="text-base sm:text-lg font-black text-foreground">
                Bạn chưa tham gia nhóm chung nào
              </h2>
              <p className="text-xs font-semibold leading-relaxed text-muted-foreground">
                Tạo một nhóm cho phòng trọ, gia đình hoặc nhóm share Netflix/Spotify rồi gửi link mời 1 chạm cho 3–4 người bạn cùng tham gia nhé!
              </p>
            </div>
            <div className="flex w-full max-w-sm flex-col gap-2 pt-1 sm:flex-row">
              <Button
                type="button"
                size="lg"
                onClick={() => setCreateOpen(true)}
                className="flex-1"
              >
                <Plus className="size-4" />
                Tạo nhóm mới
              </Button>
              <Button
                type="button"
                variant="accent"
                size="lg"
                onClick={() => setJoinOpen(true)}
                className="flex-1"
              >
                <KeyRound className="size-4" />
                Nhập mã gia nhập
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedGroupId(group.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedGroupId(group.id);
                }
              }}
              className="group flex flex-col justify-between gap-3 rounded-3xl border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card p-4 text-left shadow-[0_4px_0_0_rgba(180,165,142,0.14)] transition-all hover:border-emerald-300 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer dark:border-b-[#151A24] dark:shadow-[0_4px_0_0_rgba(0,0,0,0.3)] dark:hover:border-emerald-700"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <GroupIconBadge icon={group.icon} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-base font-black text-foreground">
                        {group.name}
                      </h2>
                      {group.my_role === "owner" && (
                        <Badge className="rounded-full bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-100 text-[10px] font-black gap-0.5 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                          <Crown className="size-2.5" />
                          Trưởng nhóm
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs font-semibold text-muted-foreground">
                      {group.description || "Nhóm chia sẻ chi tiêu TingVí"}
                    </p>
                  </div>
                </div>

                <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>

              <div className="flex items-center justify-between gap-2 border-t pt-3">
                {/* Chồng avatar thành viên */}
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex -space-x-2">
                    {group.members.slice(0, 4).map((m) => (
                      <GroupMemberAvatar
                        key={m.user_id}
                        userId={m.user_id}
                        fullName={m.full_name}
                        avatarUrl={m.avatar_url}
                        size="xs"
                      />
                    ))}
                    {group.member_count > 4 && (
                      <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[10px] font-black text-muted-foreground ring-2 ring-white dark:ring-slate-800">
                        +{group.member_count - 4}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-muted-foreground tabular-nums whitespace-nowrap">
                    {group.member_count}/{group.max_members} thành viên
                  </span>
                </div>

                {/* Nút copy nhanh mã mời 6 ký tự */}
                <button
                  type="button"
                  onClick={(e) =>
                    void handleQuickCopyCode(e, group.id, group.invite_code)
                  }
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border-2 border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-black tracking-wider text-emerald-700 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                  title="Sao chép mã mời"
                >
                  {copiedId === group.id ? (
                    <Check className="size-3" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <span>{group.invite_code}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog tạo nhóm mới */}
      <CreateGroupDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onProRequired={() => {
          setCreateOpen(false);
          openUpgradeModal("unlimited_groups");
        }}
        onCreated={(created) => {
          setGroups((prev) => [created, ...prev]);
          setSelectedGroupId(created.id);
          showToast(
            `Đã tạo nhóm "${created.name}"! Gửi mã ${created.invite_code} cho bạn bè nhé.`
          );
        }}
      />

      {/* Dialog nhập mã 6 ký tự gia nhập nhóm */}
      <JoinCodeDialog
        open={joinOpen}
        onOpenChange={setJoinOpen}
        onJoined={(joined, alreadyJoined) => {
          setGroups((prev) => {
            const exists = prev.some((g) => g.id === joined.id);
            return exists
              ? prev.map((g) => (g.id === joined.id ? joined : g))
              : [joined, ...prev];
          });
          setSelectedGroupId(joined.id);
          showToast(
            alreadyJoined
              ? `Bạn đã là thành viên của nhóm "${joined.name}".`
              : `Chào mừng bạn gia nhập nhóm "${joined.name}"!`
          );
        }}
      />

      {/* Bottom Sheet / Modal Chi tiết nhóm */}
      <GroupDetailDialog
        group={selectedGroup}
        open={Boolean(selectedGroup)}
        onOpenChange={(open) => {
          if (!open) setSelectedGroupId(null);
        }}
        onGroupUpdated={(updated, message) => {
          setGroups((prev) =>
            prev.map((g) => (g.id === updated.id ? updated : g))
          );
          showToast(message);
        }}
        onGroupRemoved={(removedId, message) => {
          setGroups((prev) => prev.filter((g) => g.id !== removedId));
          setSelectedGroupId(null);
          showToast(message);
        }}
      />
    </div>
  );
}
