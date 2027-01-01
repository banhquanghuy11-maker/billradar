"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import type { GroupDetailPayload, GroupDTO } from "@/src/lib/groups";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { GroupMemberAvatar } from "./group-icon";
import { MemberProfileDialog } from "./member-profile-dialog";

interface GroupMembersTabProps {
  group: GroupDTO;
  onGroupUpdated: (group: GroupDTO, message: string) => void;
  onDetailUpdated?: (detail: GroupDetailPayload, message: string) => void;
  onGroupRemoved: (groupId: string, message: string) => void;
}

export function GroupMembersTab({
  group,
  onGroupUpdated,
  onDetailUpdated,
  onGroupRemoved,
}: GroupMembersTabProps) {
  const isOwner = group.my_role === "owner";
  const [copied, setCopied] = React.useState<"code" | "link" | null>(null);
  const [guestName, setGuestName] = React.useState("");
  const [addingGuest, setAddingGuest] = React.useState(false);
  const [guestError, setGuestError] = React.useState<string | null>(null);
  const [deletingGuestId, setDeletingGuestId] = React.useState<string | null>(
    null
  );
  const [thresholdInput, setThresholdInput] = React.useState(
    String(group.low_fund_threshold ?? 500_000)
  );
  const [savingThreshold, setSavingThreshold] = React.useState(false);
  const [regenerating, setRegenerating] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [dissolving, setDissolving] = React.useState(false);
  const [kickingId, setKickingId] = React.useState<string | null>(null);
  const [profileUserId, setProfileUserId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setThresholdInput(String(group.low_fund_threshold ?? 500_000));
  }, [group.low_fund_threshold]);

  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/join/${group.invite_code}`
      : `/join/${group.invite_code}`;

  async function handleCopy(text: string, type: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Bỏ qua
    }
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Tham gia nhóm ${group.name} trên TingVí`,
          text: `Vào nhóm "${group.name}" bằng mã ${group.invite_code} trên TingVí nhé!`,
          url: inviteLink,
        });
        return;
      } catch {
        // Fallback sang copy link
      }
    }
    await handleCopy(inviteLink, "link");
  }

  async function handleSaveThreshold() {
    const val = Math.max(0, Math.round(Number(thresholdInput || "0")));
    setSavingThreshold(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ low_fund_threshold: val }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.group) {
        onGroupUpdated(json.group as GroupDTO, "Đã lưu mức cảnh báo quỹ thấp!");
      }
    } finally {
      setSavingThreshold(false);
    }
  }

  async function handleRegenerateCode() {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateCode: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.group) {
        onGroupUpdated(
          json.group as GroupDTO,
          `Đã tạo mã mời mới: ${(json.group as GroupDTO).invite_code}`
        );
      }
    } finally {
      setRegenerating(false);
    }
  }

  async function handleKick(userId: string) {
    setKickingId(userId);
    try {
      const res = await fetch(`/api/groups/${group.id}/members/${userId}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.group) {
        onGroupUpdated(json.group as GroupDTO, "Đã mời thành viên rời nhóm.");
      }
    } finally {
      setKickingId(null);
    }
  }

  async function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed || addingGuest) return;
    setGuestError(null);
    setAddingGuest(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/guests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.detail) {
        console.error("[GroupMembersTab] add guest error:", json);
        setGuestError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa thêm được tên bạn, bạn thử lại nhé."
          )
        );
        return;
      }
      setGuestName("");
      const nextDetail = json.detail as GroupDetailPayload;
      if (onDetailUpdated) {
        onDetailUpdated(nextDetail, `Đã thêm ${trimmed} vào nhóm!`);
      } else {
        onGroupUpdated(nextDetail.group, `Đã thêm ${trimmed} vào nhóm!`);
      }
    } catch (err) {
      console.error("[GroupMembersTab] add guest network error:", err);
      setGuestError(
        toFriendlyErrorMessage(err, "Chưa thêm được tên bạn, bạn thử lại nhé.")
      );
    } finally {
      setAddingGuest(false);
    }
  }

  async function handleDeleteGuest(guestId: string, name: string) {
    if (deletingGuestId) return;
    setGuestError(null);
    setDeletingGuestId(guestId);
    try {
      const res = await fetch(`/api/groups/${group.id}/guests/${guestId}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409 && json.hasRelatedExpenses) {
        if (
          json.canForceDelete &&
          window.confirm(
            `${name} đang có hóa đơn liên quan trong nhóm. Xóa sạch cả các phần chia của ${name}?`
          )
        ) {
          const forceRes = await fetch(
            `/api/groups/${group.id}/guests/${guestId}?force=1`,
            { method: "DELETE" }
          );
          const forceJson = await forceRes.json().catch(() => ({}));
          if (forceRes.ok && forceJson.detail) {
            const nextDetail = forceJson.detail as GroupDetailPayload;
            if (onDetailUpdated) {
              onDetailUpdated(nextDetail, `Đã xóa ${name} khỏi nhóm.`);
            } else {
              onGroupUpdated(nextDetail.group, `Đã xóa ${name} khỏi nhóm.`);
            }
          } else {
            console.error("[GroupMembersTab] force delete guest error:", forceJson);
            setGuestError(
              toFriendlyErrorMessage(
                forceJson?.error ?? { status: forceRes.status },
                "Chưa xóa được tên bạn, bạn thử lại nhé."
              )
            );
          }
        } else if (!json.canForceDelete) {
          setGuestError(
            `${name} đang có hóa đơn liên quan — chỉ trưởng nhóm mới có thể xóa.`
          );
        }
        return;
      }

      if (!res.ok || !json.detail) {
        console.error("[GroupMembersTab] delete guest error:", json);
        setGuestError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa xóa được tên bạn, bạn thử lại nhé."
          )
        );
        return;
      }
      const nextDetail = json.detail as GroupDetailPayload;
      if (onDetailUpdated) {
        onDetailUpdated(nextDetail, `Đã xóa ${name} khỏi nhóm.`);
      } else {
        onGroupUpdated(nextDetail.group, `Đã xóa ${name} khỏi nhóm.`);
      }
    } finally {
      setDeletingGuestId(null);
    }
  }

  async function handleLeave() {
    if (!window.confirm(`Bạn chắc chắn muốn rời nhóm "${group.name}"?`)) return;
    setLeaving(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/leave`, {
        method: "POST",
      });
      if (res.ok) {
        onGroupRemoved(group.id, `Đã rời nhóm "${group.name}".`);
      }
    } finally {
      setLeaving(false);
    }
  }

  async function handleDissolve() {
    if (
      !window.confirm(
        `Giải tán vĩnh viễn nhóm "${group.name}"? Toàn bộ lịch sử chia tiền trong nhóm sẽ bị xóa.`
      )
    ) {
      return;
    }
    setDissolving(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, { method: "DELETE" });
      if (res.ok) {
        onGroupRemoved(group.id, `Đã giải tán nhóm "${group.name}".`);
      }
    } finally {
      setDissolving(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Mã mời & Chia sẻ nhanh 1 chạm */}
      <div className="rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3]/55 p-3 space-y-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold text-muted-foreground">
              Mã mời 6 ký tự
            </p>
            <p className="font-mono text-lg font-black tracking-[0.2em] text-emerald-700 dark:text-emerald-300">
              {group.invite_code}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {isOwner && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={regenerating}
                onClick={() => void handleRegenerateCode()}
                aria-label="Đổi mã mới"
              >
                <RefreshCw
                  className={
                    regenerating ? "size-3.5 animate-spin" : "size-3.5"
                  }
                />
              </Button>
            )}
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleCopy(group.invite_code, "code")}
            >
              {copied === "code" ? (
                <Check className="size-3.5 text-emerald-600" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied === "code" ? "Đã chép" : "Chép mã"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => void handleCopy(inviteLink, "link")}
          >
            {copied === "link" ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {copied === "link" ? "Đã chép link" : "Chép link mời"}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="default"
            onClick={() => void handleShare()}
          >
            <Share2 className="size-3.5" />
            Gửi Zalo / Tin nhắn
          </Button>
        </div>
      </div>

      {/* Thêm nhanh tên bạn bè không cần tài khoản */}
      <div className="rounded-2xl border-2 border-border bg-muted/25 p-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <UserPlus className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          <p className="text-xs font-black text-foreground">
            Thêm bạn (không cần app)
          </p>
        </div>
        <form onSubmit={(e) => void handleAddGuest(e)} className="flex gap-2">
          <Input
            autoComplete="off"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Nhập tên (VD: Tuấn, Hải...)"
            maxLength={40}
            className="h-9 flex-1 text-xs font-extrabold"
          />
          <Button
            type="submit"
            size="xs"
            disabled={
              addingGuest ||
              !guestName.trim() ||
              group.member_count >= group.max_members
            }
            className="shrink-0"
          >
            {addingGuest ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            <span>Thêm</span>
          </Button>
        </form>
        {guestError && (
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
            {guestError}
          </p>
        )}
      </div>

      {/* Danh sách thành viên */}
      <div className="space-y-1.5">
        <p className="text-xs font-black text-muted-foreground">
          Thành viên ({group.member_count}/{group.max_members})
        </p>
        {group.members.map((m) => (
          <div
            key={m.participant_id}
            className="flex items-center justify-between gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2"
          >
            <button
              type="button"
              disabled={m.is_guest}
              onClick={() => {
                if (!m.is_guest) setProfileUserId(m.user_id);
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer disabled:cursor-default"
            >
              <GroupMemberAvatar
                userId={m.user_id}
                fullName={m.full_name}
                avatarUrl={m.avatar_url}
                size="sm"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs sm:text-sm font-black text-foreground">
                    {m.is_me ? `${m.full_name} (Bạn)` : m.full_name}
                  </p>
                  {m.is_pro && <ProCrownBadge size="xs" />}
                  {m.is_guest && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-black text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      Khách
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold text-muted-foreground">
                  {m.is_guest ? (
                    "Không cần tài khoản"
                  ) : m.role === "owner" ? (
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Crown className="size-3" /> Trưởng nhóm
                    </span>
                  ) : (
                    "Thành viên"
                  )}
                </p>
              </div>
            </button>

            {m.is_guest ? (
              <button
                type="button"
                disabled={deletingGuestId === m.user_id}
                onClick={() => void handleDeleteGuest(m.user_id, m.full_name)}
                aria-label={`Xóa ${m.full_name}`}
                className="flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                {deletingGuestId === m.user_id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
              </button>
            ) : (
              isOwner &&
              !m.is_me && (
                <button
                  type="button"
                  disabled={kickingId === m.user_id}
                  onClick={() => void handleKick(m.user_id)}
                  aria-label={`Mời ${m.full_name} rời nhóm`}
                  className="flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                >
                  {kickingId === m.user_id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <UserMinus className="size-4" />
                  )}
                </button>
              )
            )}
          </div>
        ))}
      </div>

      {/* Cài đặt ngưỡng cảnh báo quỹ thấp (chỉ trưởng nhóm + chế độ Quỹ chung) */}
      {isOwner && group.group_mode === "fund" && (
        <div className="rounded-2xl border-2 border-border bg-muted/30 p-3 space-y-2">
          <p className="text-xs font-black text-foreground">
            Cảnh báo khi quỹ xuống dưới (đ)
          </p>
          <div className="flex items-center gap-2">
            <MoneyInput
              autoComplete="off"
              value={thresholdInput}
              onValueChange={setThresholdInput}
              className="h-9 flex-1 text-sm font-black tabular-nums"
            />
            <Button
              type="button"
              size="xs"
              disabled={savingThreshold}
              onClick={() => void handleSaveThreshold()}
            >
              {savingThreshold && <Loader2 className="size-3.5 animate-spin" />}
              Lưu
            </Button>
          </div>
        </div>
      )}

      {/* Rời nhóm / Giải tán nhóm */}
      <div className="flex items-center gap-2 pt-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={leaving}
          onClick={() => void handleLeave()}
          className="flex-1 text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900"
        >
          {leaving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <LogOut className="size-4" />
          )}
          Rời nhóm
        </Button>

        {isOwner && (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={dissolving}
            onClick={() => void handleDissolve()}
            className="flex-1"
          >
            {dissolving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            Giải tán nhóm
          </Button>
        )}
      </div>

      <MemberProfileDialog
        groupId={group.id}
        userId={profileUserId}
        open={Boolean(profileUserId)}
        onOpenChange={(open) => {
          if (!open) setProfileUserId(null);
        }}
      />
    </div>
  );
}
