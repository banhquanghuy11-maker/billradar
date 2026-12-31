"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Link2,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  Trash2,
  UserMinus,
  Users,
} from "lucide-react";
import { cn } from "cn";
import {
  GROUP_ICON_OPTIONS,
  type GroupDTO,
  type GroupIconKey,
} from "@/src/lib/groups";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  GroupIconBadge,
  GroupIconGlyph,
  GroupMemberAvatar,
} from "./group-icon";
import { MemberProfileDialog } from "./member-profile-dialog";

interface GroupDetailDialogProps {
  group: GroupDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGroupUpdated: (group: GroupDTO, message: string) => void;
  onGroupRemoved: (groupId: string, message: string) => void;
}

export function GroupDetailDialog({
  group,
  open,
  onOpenChange,
  onGroupUpdated,
  onGroupRemoved,
}: GroupDetailDialogProps) {
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [regenerating, setRegenerating] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [editIcon, setEditIcon] = React.useState<GroupIconKey>("users");
  const [savingEdit, setSavingEdit] = React.useState(false);

  const [removingUserId, setRemovingUserId] = React.useState<string | null>(
    null
  );
  const [viewingMemberId, setViewingMemberId] = React.useState<string | null>(
    null
  );
  const [confirmAction, setConfirmAction] = React.useState<
    "leave" | "dissolve" | null
  >(null);
  const [processingDanger, setProcessingDanger] = React.useState(false);

  React.useEffect(() => {
    if (open && group) {
      setCopiedCode(false);
      setCopiedLink(false);
      setErrorMessage(null);
      setEditing(false);
      setConfirmAction(null);
      setEditName(group.name);
      setEditDescription(group.description ?? "");
      setEditIcon((group.icon as GroupIconKey) || "users");
    }
  }, [open, group]);

  if (!group) return null;

  const isOwner = group.my_role === "owner";
  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/join/${group.invite_code}`
      : `/join/${group.invite_code}`;

  async function handleCopyCode() {
    if (!group) return;
    try {
      await navigator.clipboard.writeText(group.invite_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      // Bỏ qua
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Bỏ qua
    }
  }

  async function handleRegenerateCode() {
    if (!group || !isOwner) return;
    const ok = window.confirm(
      "Đổi mã mời mới sẽ làm mã và link cũ không còn hiệu lực. Bạn muốn tạo mã mới chứ?"
    );
    if (!ok) return;

    setErrorMessage(null);
    setRegenerating(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateCode: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.group) {
        setErrorMessage(data.error || "Không thể tạo mã mời mới.");
        return;
      }
      onGroupUpdated(data.group as GroupDTO, "Đã tạo mã mời 6 ký tự mới!");
    } catch {
      setErrorMessage("Lỗi kết nối khi đổi mã mời.");
    } finally {
      setRegenerating(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!group || !isOwner) return;

    setErrorMessage(null);
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || null,
          icon: editIcon,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.group) {
        setErrorMessage(data.error || "Không thể lưu thông tin nhóm.");
        return;
      }
      setEditing(false);
      onGroupUpdated(data.group as GroupDTO, "Đã cập nhật thông tin nhóm!");
    } catch {
      setErrorMessage("Lỗi kết nối khi lưu thông tin nhóm.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleKickMember(targetUserId: string, targetName: string) {
    if (!group || !isOwner) return;
    const confirmed = window.confirm(
      `Bạn muốn mời "${targetName}" ra khỏi nhóm "${group.name}"?`
    );
    if (!confirmed) return;

    setErrorMessage(null);
    setRemovingUserId(targetUserId);
    try {
      const res = await fetch(
        `/api/groups/${group.id}/members/${targetUserId}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.group) {
        setErrorMessage(data.error || "Không thể mời thành viên ra khỏi nhóm.");
        return;
      }
      onGroupUpdated(
        data.group as GroupDTO,
        `Đã mời "${targetName}" ra khỏi nhóm.`
      );
    } catch {
      setErrorMessage("Lỗi kết nối khi xóa thành viên.");
    } finally {
      setRemovingUserId(null);
    }
  }

  async function handleLeaveGroup() {
    if (!group) return;
    setErrorMessage(null);
    setProcessingDanger(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/leave`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Không thể rời nhóm.");
        return;
      }
      onOpenChange(false);
      onGroupRemoved(
        group.id,
        data.message || `Bạn đã rời nhóm "${group.name}".`
      );
    } catch {
      setErrorMessage("Lỗi kết nối khi rời nhóm.");
    } finally {
      setProcessingDanger(false);
    }
  }

  async function handleDissolveGroup() {
    if (!group || !isOwner) return;
    setErrorMessage(null);
    setProcessingDanger(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Không thể giải tán nhóm.");
        return;
      }
      onOpenChange(false);
      onGroupRemoved(
        group.id,
        data.message || `Đã giải tán nhóm "${group.name}".`
      );
    } catch {
      setErrorMessage("Lỗi kết nối khi giải tán nhóm.");
    } finally {
      setProcessingDanger(false);
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        {/* Header chi tiết nhóm */}
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <GroupIconBadge icon={group.icon} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <DialogTitle className="text-lg font-black truncate">
                    {group.name}
                  </DialogTitle>
                  {isOwner && (
                    <Badge className="rounded-full bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-100 text-[10px] font-black gap-0.5 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                      <Crown className="size-3" />
                      Trưởng nhóm
                    </Badge>
                  )}
                </div>
                <DialogDescription className="text-xs font-semibold truncate">
                  {group.description ||
                    `${group.member_count} / ${group.max_members} thành viên`}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-2 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-6">
          {errorMessage && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* HỘP MÃ MỜI 6 KÝ TỰ + LINK MỜI */}
          <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-card to-pink-50/40 p-4 space-y-3 dark:border-emerald-900/70 dark:from-emerald-950/30 dark:via-card dark:to-pink-950/20">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Mã mời nhóm (gửi cho bạn bè)
              </span>
              {isOwner && (
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={() => void handleRegenerateCode()}
                  className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-extrabold text-muted-foreground hover:text-foreground border cursor-pointer disabled:opacity-50 dark:bg-slate-900"
                >
                  <RefreshCw
                    className={cn("size-3", regenerating && "animate-spin")}
                  />
                  Đổi mã mới
                </button>
              )}
            </div>

            <div className="flex items-center justify-center rounded-2xl border-2 border-dashed border-emerald-300 bg-white/90 py-3 px-4 dark:border-emerald-800 dark:bg-slate-900/80">
              <span className="font-mono text-2xl sm:text-3xl font-black tracking-[0.3em] text-emerald-600 dark:text-emerald-400 select-all">
                {group.invite_code}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyCode()}
              >
                {copiedCode ? (
                  <>
                    <Check className="size-3.5 text-emerald-600" />
                    Đã copy mã
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    Copy mã
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => void handleCopyLink()}
              >
                {copiedLink ? (
                  <>
                    <Check className="size-3.5" />
                    Đã copy link!
                  </>
                ) : (
                  <>
                    <Link2 className="size-3.5" />
                    Copy link mời
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* CHỈNH SỬA NHÓM (CHỈ TRƯỞNG NHÓM) */}
          {isOwner && (
            <div className="space-y-2">
              {!editing ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setEditing(true)}
                >
                  <Pencil className="size-3.5" />
                  Đổi tên, mô tả hoặc biểu tượng nhóm
                </Button>
              ) : (
                <form
                  onSubmit={handleSaveEdit}
                  className="rounded-2xl border-2 bg-muted/25 p-3.5 space-y-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-group-name" className="text-xs font-extrabold">
                      Tên nhóm
                    </Label>
                    <Input
                      id="edit-group-name"
                      maxLength={60}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-group-desc" className="text-xs font-extrabold">
                      Mô tả ngắn
                    </Label>
                    <Input
                      id="edit-group-desc"
                      maxLength={160}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Mô tả ngắn..."
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {GROUP_ICON_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setEditIcon(opt.key)}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold cursor-pointer",
                          editIcon === opt.key
                            ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-border bg-card text-muted-foreground"
                        )}
                      >
                        <GroupIconGlyph icon={opt.key} className="size-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingEdit}
                      onClick={() => setEditing(false)}
                    >
                      Hủy
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={savingEdit || editName.trim().length < 2}
                      className="flex-1"
                    >
                      {savingEdit && <Loader2 className="size-3.5 animate-spin" />}
                      Lưu thay đổi
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          <Separator />

          {/* DANH SÁCH THÀNH VIÊN */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-muted-foreground">
                <Users className="size-3.5 text-primary" />
                Thành viên ({group.member_count} / {group.max_members})
              </h4>
            </div>

            <div className="space-y-2">
              {group.members.map((member) => (
                <div
                  key={member.user_id}
                  className="flex items-center justify-between gap-2.5 rounded-2xl border-2 bg-muted/20 px-3 py-2.5 transition-colors hover:border-emerald-200 dark:hover:border-emerald-800"
                >
                  <button
                    type="button"
                    onClick={() => setViewingMemberId(member.user_id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer focus:outline-none"
                    title={`Xem hồ sơ của ${member.full_name}`}
                  >
                    <GroupMemberAvatar
                      userId={member.user_id}
                      fullName={member.full_name}
                      avatarUrl={member.avatar_url}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-extrabold text-foreground hover:text-primary transition-colors">
                          {member.full_name}
                        </p>
                        {member.is_pro && <ProCrownBadge size="xs" />}
                        {member.is_me && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Bạn
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {member.role === "owner" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                            <Crown className="size-3" />
                            Trưởng nhóm
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            Thành viên
                          </span>
                        )}
                        <span className="text-[10px] font-bold text-primary/80">
                          • Xem hồ sơ
                        </span>
                      </div>
                    </div>
                  </button>

                  {isOwner && !member.is_me && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={removingUserId === member.user_id}
                      onClick={() =>
                        void handleKickMember(member.user_id, member.full_name)
                      }
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 shrink-0"
                    >
                      {removingUserId === member.user_id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <UserMinus className="size-3.5" />
                      )}
                      Mời ra
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* RỜI NHÓM / GIẢI TÁN NHÓM CÓ XÁC NHẬN RÕ RÀNG */}
          {confirmAction ? (
            <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/70 p-3.5 space-y-3 dark:border-rose-900 dark:bg-rose-950/30">
              <p className="text-xs font-extrabold text-rose-800 dark:text-rose-200 leading-relaxed">
                {confirmAction === "dissolve"
                  ? `Bạn chắc chắn muốn giải tán vĩnh viễn nhóm "${group.name}"? Tất cả thành viên sẽ bị gỡ khỏi nhóm và mã mời cũ không còn dùng được.`
                  : isOwner && group.member_count > 1
                    ? `Bạn đang là Trưởng nhóm. Khi rời nhóm "${group.name}", quyền Trưởng nhóm sẽ tự động chuyển cho thành viên tham gia sớm nhất.`
                    : isOwner && group.member_count <= 1
                      ? `Bạn là thành viên duy nhất. Rời nhóm sẽ tự động giải tán nhóm "${group.name}".`
                      : `Bạn chắc chắn muốn rời khỏi nhóm "${group.name}"?`}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={processingDanger}
                  onClick={() => setConfirmAction(null)}
                  className="flex-1"
                >
                  Quay lại
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={processingDanger}
                  onClick={() =>
                    void (confirmAction === "dissolve"
                      ? handleDissolveGroup()
                      : handleLeaveGroup())
                  }
                  className="flex-1"
                >
                  {processingDanger && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  {confirmAction === "dissolve"
                    ? "Xác nhận giải tán"
                    : "Xác nhận rời nhóm"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmAction("leave")}
                className="flex-1"
              >
                <LogOut className="size-4" />
                Rời nhóm
              </Button>
              {isOwner && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmAction("dissolve")}
                  className="flex-1"
                >
                  <Trash2 className="size-4" />
                  Giải tán nhóm
                </Button>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>

    {/* Thẻ Hồ sơ thành viên trong nhóm chung (riêng tư tuyệt đối) */}
    <MemberProfileDialog
      groupId={group.id}
      userId={viewingMemberId}
      open={Boolean(viewingMemberId)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setViewingMemberId(null);
      }}
    />
    </>
  );
}
