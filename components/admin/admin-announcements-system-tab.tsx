"use client";

import * as React from "react";
import {
  CheckCircle2,
  Loader2,
  Megaphone,
  Pencil,
  Play,
  Plus,
  ServerCog,
  Trash2,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { AdminAnnouncementRow, AdminOverviewDTO } from "./admin-types";

interface AdminAnnouncementsSystemTabProps {
  data: AdminOverviewDTO;
  onAnnouncementsChanged: (next: AdminAnnouncementRow[]) => void;
  onRefreshAll: () => Promise<void>;
  onNotice: (type: "success" | "error", text: string) => void;
}

const TONE_OPTIONS: Array<{
  value: "cream" | "mint" | "pink";
  label: string;
  swatch: string;
}> = [
  { value: "cream", label: "Kem", swatch: "bg-[#FEF3C7] border-amber-300" },
  { value: "mint", label: "Xanh", swatch: "bg-[#E8FBF3] border-emerald-300" },
  { value: "pink", label: "Hồng", swatch: "bg-[#FFE4EC] border-rose-300" },
];

export function AdminAnnouncementsSystemTab({
  data,
  onAnnouncementsChanged,
  onRefreshAll,
  onNotice,
}: AdminAnnouncementsSystemTabProps) {
  const announcements = data.announcements ?? [];
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [ctaLabel, setCtaLabel] = React.useState("");
  const [ctaHref, setCtaHref] = React.useState("");
  const [tone, setTone] = React.useState<"cream" | "mint" | "pink">("mint");
  const [savingAnn, setSavingAnn] = React.useState(false);
  const [busyAnnId, setBusyAnnId] = React.useState<string | null>(null);

  // Công cụ vận hành: Chạy tay Cron nhắc nhở
  const [runningCron, setRunningCron] = React.useState(false);

  function startNew() {
    setEditingId(null);
    setTitle("");
    setMessage("");
    setCtaLabel("");
    setCtaHref("");
    setTone("mint");
    setFormOpen(true);
  }

  function startEdit(ann: AdminAnnouncementRow) {
    setEditingId(ann.id);
    setTitle(ann.title);
    setMessage(ann.message);
    setCtaLabel(ann.cta_label ?? "");
    setCtaHref(ann.cta_href ?? "");
    setTone(
      ann.tone === "cream" || ann.tone === "pink" ? ann.tone : "mint"
    );
    setFormOpen(true);
  }

  async function handleSaveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      onNotice("error", "Tiêu đề thông báo cần ít nhất 2 ký tự.");
      return;
    }

    setSavingAnn(true);
    try {
      const endpoint = editingId
        ? `/api/admin/announcements/${editingId}`
        : "/api/admin/announcements";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          cta_label: ctaLabel.trim() || null,
          cta_href: ctaHref.trim() || null,
          tone,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.announcement) {
        onNotice("error", json.error || "Chưa lưu được thông báo.");
        return;
      }

      const saved = json.announcement as AdminAnnouncementRow;
      if (editingId) {
        onAnnouncementsChanged(
          announcements.map((a) => (a.id === editingId ? saved : a))
        );
        onNotice("success", "Đã cập nhật thông báo toàn app!");
      } else {
        onAnnouncementsChanged([saved, ...announcements]);
        onNotice("success", "Đã phát thông báo lên Trang chủ!");
      }
      setFormOpen(false);
      setEditingId(null);
    } catch {
      onNotice("error", "Lỗi kết nối máy chủ.");
    } finally {
      setSavingAnn(false);
    }
  }

  async function handleToggleAnnouncement(
    ann: AdminAnnouncementRow,
    nextActive: boolean
  ) {
    setBusyAnnId(ann.id);
    try {
      const res = await fetch(`/api/admin/announcements/${ann.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      if (!res.ok) {
        onNotice("error", "Không đổi được trạng thái thông báo.");
        return;
      }
      onAnnouncementsChanged(
        announcements.map((a) =>
          a.id === ann.id ? { ...a, is_active: nextActive } : a
        )
      );
      onNotice(
        "success",
        nextActive ? "Đã bật hiển thị thông báo!" : "Đã tắt thông báo."
      );
    } finally {
      setBusyAnnId(null);
    }
  }

  async function handleDeleteAnnouncement(ann: AdminAnnouncementRow) {
    setBusyAnnId(ann.id);
    try {
      const res = await fetch(`/api/admin/announcements/${ann.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        onNotice("error", "Không xóa được thông báo.");
        return;
      }
      onAnnouncementsChanged(announcements.filter((a) => a.id !== ann.id));
      onNotice("success", "Đã xóa thông báo.");
    } finally {
      setBusyAnnId(null);
    }
  }

  async function handleRunCron() {
    setRunningCron(true);
    try {
      const res = await fetch("/api/admin/trigger-cron", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice("error", json.error || "Chạy nhắc hạn thất bại.");
        return;
      }
      onNotice(
        "success",
        `Đã quét ${json.scanned ?? 0} khoản · Push: ${json.push_sent ?? 0} · Email: ${json.email_sent ?? 0}`
      );
      await onRefreshAll();
    } catch {
      onNotice("error", "Lỗi kết nối khi chạy nhắc hạn.");
    } finally {
      setRunningCron(false);
    }
  }

  const sys = data.system_status;
  const healthItems = [
    { label: "Supabase DB", ok: sys.supabase_db },
    { label: "Gmail SMTP", ok: sys.gmail_smtp },
    { label: "Web Push", ok: sys.vapid_push },
    { label: "Cron Secret", ok: sys.cron_secret },
    { label: "Duyệt nhanh HMAC", ok: Boolean(sys.quick_action) },
  ];

  return (
    <div className="space-y-4">
      {/* 1. PHÁT THÔNG BÁO TOÀN APP */}
      <Card className="border-emerald-200/80 dark:border-emerald-900/60">
        <CardContent className="space-y-3.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-300">
                <Megaphone className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm sm:text-base font-black text-foreground">
                  Thông báo toàn app ({announcements.length})
                </h2>
                <p className="text-[11px] font-bold text-muted-foreground">
                  Hiện banner pastel trên Trang chủ mọi người dùng
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="xs"
              variant={formOpen ? "outline" : "default"}
              onClick={() => (formOpen ? setFormOpen(false) : startNew())}
            >
              <Plus
                className={cn("size-3.5 transition-transform", formOpen && "rotate-45")}
              />
              <span>{formOpen ? "Đóng" : "Tạo mới"}</span>
            </Button>
          </div>

          {formOpen && (
            <form
              onSubmit={handleSaveAnnouncement}
              className="space-y-3 rounded-2xl border-2 border-dashed border-emerald-300 bg-[#E8FBF3]/30 p-3 dark:border-emerald-800 dark:bg-emerald-950/20"
            >
              <div className="space-y-1">
                <Label className="text-xs font-extrabold">Tiêu đề ngắn</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: 🎉 TingVí 3.0 ra mắt — Ưu đãi Pro chỉ từ 2k!"
                  maxLength={100}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-extrabold">Nội dung ngắn</Label>
                <Textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="VD: Dùng thử Ghim chi 1 chạm, Sổ Vay Nợ và Lịch nhiệt hoàn toàn miễn phí."
                  maxLength={300}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs font-extrabold">
                    Nút bấm (tùy chọn)
                  </Label>
                  <Input
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="VD: Xem ngay"
                    maxLength={40}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-extrabold">
                    Đường dẫn (hoặc copy:MÃ)
                  </Label>
                  <Input
                    value={ctaHref}
                    onChange={(e) => setCtaHref(e.target.value)}
                    placeholder="VD: /pro hoặc copy:TINGVI50"
                    maxLength={240}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-muted-foreground">
                  Màu pastel:
                </span>
                {TONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTone(opt.value)}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-black transition-all cursor-pointer",
                      tone === opt.value
                        ? "border-foreground ring-2 ring-primary/30"
                        : "border-border opacity-75",
                      opt.swatch,
                      "text-slate-900"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <Button type="submit" size="sm" disabled={savingAnn} className="w-full">
                {savingAnn && <Loader2 className="size-4 animate-spin" />}
                {editingId ? "Lưu chỉnh sửa" : "Phát thông báo ngay"}
              </Button>
            </form>
          )}

          {announcements.length === 0 ? (
            <p className="py-4 text-center text-xs font-bold text-muted-foreground">
              Chưa có thông báo nào. Bấm &ldquo;Tạo mới&rdquo; để phát banner lên Trang chủ!
            </p>
          ) : (
            <div className="space-y-2">
              {announcements.map((ann) => {
                const busy = busyAnnId === ann.id;
                return (
                  <div
                    key={ann.id}
                    className={cn(
                      "flex items-start justify-between gap-2.5 rounded-2xl border-2 p-3 transition-opacity",
                      ann.is_active
                        ? "border-border bg-muted/25"
                        : "border-border/60 bg-muted/15 opacity-60"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-black text-foreground">
                          {ann.title}
                        </p>
                        <Badge variant="outline" className="rounded-full text-[10px] font-black">
                          {ann.tone === "pink"
                            ? "Hồng"
                            : ann.tone === "cream"
                              ? "Kem"
                              : "Xanh"}
                        </Badge>
                      </div>
                      {ann.message && (
                        <p className="text-xs font-semibold text-muted-foreground">
                          {ann.message}
                        </p>
                      )}
                      {ann.cta_label && (
                        <p className="text-[11px] font-bold text-primary">
                          Nút: {ann.cta_label} → {ann.cta_href}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(ann)}
                        aria-label="Sửa thông báo"
                        className="inline-flex size-8 items-center justify-center rounded-xl border bg-card text-foreground cursor-pointer"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <Switch
                        checked={ann.is_active}
                        disabled={busy}
                        onCheckedChange={(checked) =>
                          void handleToggleAnnouncement(ann, checked)
                        }
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteAnnouncement(ann)}
                        aria-label="Xóa thông báo"
                        className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. TRẠNG THÁI CẤU HÌNH HỆ THỐNG (KHÔNG BAO GIỜ LỘ SECRET) */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/70 dark:text-sky-300">
                <ServerCog className="size-4" />
              </span>
              <h2 className="text-sm sm:text-base font-black text-foreground">
                Trạng thái hệ thống
              </h2>
            </div>

            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={runningCron}
              onClick={() => void handleRunCron()}
            >
              {runningCron ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Play className="size-3.5 text-emerald-600" />
              )}
              Chạy nhắc hạn
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {healthItems.map((item) => (
              <div
                key={item.label}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-xs font-extrabold",
                  item.ok
                    ? "border-emerald-200/80 bg-[#E8FBF3]/45 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "border-rose-200/80 bg-[#FFE4EC]/45 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                )}
              >
                <span className="truncate">{item.label}</span>
                {item.ok ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="size-4 shrink-0 text-rose-500" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
