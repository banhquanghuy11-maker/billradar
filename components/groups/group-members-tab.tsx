"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  RefreshCw,
  Share2,
  Trash2,
  UserMinus,
} from "lucide-react";
import type { GroupDTO } from "@/src/lib/groups";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/money-input";
import { GroupMemberAvatar } from "./group-icon";
import { MemberProfileDialog } from "./member-profile-dialog";

interface GroupMembersTabProps {
  group: GroupDTO;
  onGroupUpdated: (group: GroupDTO, message: string) => void;
  onGroupRemoved: (groupId: string, message: string) => void;
}

export function GroupMembersTab({
  group,
  onGroupUpdated,
  onGroupRemoved,
}: GroupMembersTabProps) {
  const isOwner = group.my_role === "owner";
  const [copied, setCopied] = React.useState<"code" | "link" | null>(null);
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

      {/* Danh sách thành viên */}
      <div className="space-y-1.5">
        <p className="text-xs font-black text-muted-foreground">
          Thành viên ({group.member_count}/{group.max_members})
        </p>
        {group.members.map((m) => (
          <div
            key={m.user_id}
            className="flex items-center justify-between gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2"
          >
            <button
              type="button"
              onClick={() => setProfileUserId(m.user_id)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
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
                </div>
                <p className="text-[11px] font-bold text-muted-foreground">
                  {m.role === "owner" ? (
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Crown className="size-3" /> Trưởng nhóm
                    </span>
                  ) : (
                    "Thành viên"
                  )}
                </p>
              </div>
            </button>

            {isOwner && !m.is_me && (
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
