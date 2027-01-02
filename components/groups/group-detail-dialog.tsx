"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Loader2,
  Minus,
  Plus,
  RotateCw,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type {
  GroupBillCardPayload,
  GroupBillQrRecipient,
} from "@/src/lib/group-bill-card-generator";
import type {
  GroupDetailPayload,
  GroupDTO,
  GroupExpenseDTO,
} from "@/src/lib/groups";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { getTxCategoryMeta } from "@/src/lib/wallets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AddGroupExpenseDialog,
  type GroupExpenseEntryType,
} from "./add-group-expense-dialog";
import { GroupIconBadge } from "./group-icon";
import { GroupMembersTab } from "./group-members-tab";
import { GroupSettlementsTab } from "./group-settlements-tab";
import { ShareGroupBillDialog } from "./share-group-bill-dialog";

interface GroupDetailDialogProps {
  group: GroupDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGroupUpdated: (group: GroupDTO, message: string) => void;
  onGroupRemoved: (groupId: string, message: string) => void;
}

type DetailTab = "activity" | "settle" | "members";

function formatVnShortDay(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}`;
}

export function GroupDetailDialog({
  group,
  open,
  onOpenChange,
  onGroupUpdated,
  onGroupRemoved,
}: GroupDetailDialogProps) {
  const [tab, setTab] = React.useState<DetailTab>("activity");
  const [detail, setDetail] = React.useState<GroupDetailPayload | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [expandedExpenseId, setExpandedExpenseId] = React.useState<
    string | null
  >(null);
  const [deletingExpenseId, setDeletingExpenseId] = React.useState<
    string | null
  >(null);
  const [addEntryType, setAddEntryType] =
    React.useState<GroupExpenseEntryType | null>(null);
  const [sharingExpense, setSharingExpense] =
    React.useState<GroupExpenseDTO | null>(null);

  const loadDetail = React.useCallback(async (groupId: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[GroupDetailDialog] loadDetail error:", json);
        setLoadError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa tải được chi tiết nhóm, bạn thử lại nhé."
          )
        );
        return;
      }
      setDetail(json as GroupDetailPayload);
    } catch (err) {
      console.error("[GroupDetailDialog] loadDetail network error:", err);
      setLoadError(
        toFriendlyErrorMessage(
          err,
          "Chưa tải được chi tiết nhóm, bạn thử lại nhé."
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open && group) {
      setTab(
        (group.pending_incoming_settlements_count ?? 0) > 0
          ? "settle"
          : "activity"
      );
      setExpandedExpenseId(null);
      void loadDetail(group.id);
    } else if (!open) {
      setDetail(null);
    }
  }, [open, group, loadDetail]);

  if (!group) return null;

  const activeGroup = detail?.group ?? group;
  const isFundMode = activeGroup.group_mode === "fund";
  const me = activeGroup.members.find((m) => m.is_me) ?? null;
  const memberMap = new Map(
    activeGroup.members.map((m) => [m.participant_id, m])
  );
  const myBalance = activeGroup.my_net_balance ?? 0;
  const pendingIncoming = activeGroup.pending_incoming_settlements_count ?? 0;
  const isLowFund =
    isFundMode && activeGroup.fund_balance <= activeGroup.low_fund_threshold;

  async function handleDeleteExpense(exp: GroupExpenseDTO) {
    if (deletingExpenseId) return;
    setDeletingExpenseId(exp.id);
    try {
      const res = await fetch(
        `/api/groups/${activeGroup.id}/expenses/${exp.id}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.detail) {
        const nextDetail = json.detail as GroupDetailPayload;
        setDetail(nextDetail);
        onGroupUpdated(nextDetail.group, "Đã xóa khoản chi nhóm.");
        window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      }
    } finally {
      setDeletingExpenseId(null);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg max-h-[92dvh] flex flex-col overflow-hidden">
          {/* Header gọn */}
          <div className="shrink-0 space-y-3 px-4 pt-3 pb-2 md:px-5 md:pt-4">
            <DialogHeader className="pr-10">
              <DialogTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
                <GroupIconBadge icon={activeGroup.icon} size="sm" />
                <span className="truncate">{activeGroup.name}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {isFundMode ? "Quỹ chung" : "Chia tiền"}
                </span>
              </DialogTitle>
            </DialogHeader>

            {/* Khối đầu gọn: Tổng quan trạng thái + Nút hành động chính */}
            <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 space-y-2.5 dark:border-white/8 dark:bg-slate-800/50">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {isFundMode ? "Số dư Quỹ chung" : "Trạng thái của bạn"}
                  </p>
                  {isFundMode ? (
                    <p
                      className={cn(
                        "mt-0.5 text-xl font-bold tabular-nums",
                        isLowFund
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                    >
                      {formatVND(activeGroup.fund_balance)}
                    </p>
                  ) : (
                    <p
                      className={cn(
                        "mt-0.5 text-lg sm:text-xl font-bold tabular-nums",
                        myBalance > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : myBalance < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground"
                      )}
                    >
                      {myBalance > 0
                        ? `Bạn được nhận +${formatVND(myBalance)}`
                        : myBalance < 0
                          ? `Bạn cần trả -${formatVND(Math.abs(myBalance))}`
                          : "Đã sòng phẳng"}
                    </p>
                  )}
                </div>

                {!isFundMode && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setAddEntryType("split_bill")}
                  >
                    <Plus className="size-4" />
                    Thêm hóa đơn
                  </Button>
                )}
              </div>

              {isFundMode && (
                <>
                  {isLowFund && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        Quỹ sắp cạn (dưới{" "}
                        {formatShortCompactVnd(activeGroup.low_fund_threshold)})
                      </span>
                      <button
                        type="button"
                        onClick={() => setAddEntryType("fund_deposit")}
                        className="shrink-0 rounded-lg bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-100 cursor-pointer"
                      >
                        Góp thêm
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setAddEntryType("fund_deposit")}
                    >
                      <Plus className="size-4" />
                      Góp quỹ
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      onClick={() => setAddEntryType("fund_spend")}
                    >
                      <Minus className="size-4" />
                      Chi từ quỹ
                    </Button>
                  </div>
                </>
              )}
            </div>

            {/* 3 Tab segmented Tactile */}
            <div
              role="tablist"
              className="grid grid-cols-3 gap-1 rounded-2xl border-2 border-slate-200 bg-slate-100 p-1 dark:border-[#2A3E48] dark:bg-[#162329]"
            >
              {(
                [
                  { id: "activity" as const, label: "Hoạt động" },
                  {
                    id: "settle" as const,
                    label: isFundMode ? "Thống kê quỹ" : "Tổng kết",
                  },
                  { id: "members" as const, label: "Thành viên" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "relative min-h-8.5 rounded-xl px-2 py-1 text-xs leading-tight whitespace-nowrap transition-all cursor-pointer",
                    tab === t.id
                      ? "tactile-chip border-slate-200 bg-white font-black text-slate-900 dark:border-[#344C59] dark:bg-[#243640] dark:text-white"
                      : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  )}
                >
                  {t.label}
                  {t.id === "settle" && pendingIncoming > 0 && (
                    <span className="ml-1 inline-flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                      {pendingIncoming}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Nội dung cuộn mượt */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5">
            {loadError && (
              <Alert variant="destructive" className="mb-3 rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="min-w-0 flex-1">{loadError}</span>
                  <button
                    type="button"
                    onClick={() => void loadDetail(group.id)}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-black text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
                  >
                    <RotateCw className="size-3" />
                    <span>Thử lại</span>
                  </button>
                </AlertDescription>
              </Alert>
            )}
            {loading && !detail ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-14 w-full rounded-2xl" />
                <Skeleton className="h-14 w-full rounded-2xl" />
              </div>
            ) : tab === "activity" ? (
              <div className="space-y-2">
                {(detail?.expenses ?? []).length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 px-4 py-8 text-center dark:bg-slate-800/50">
                    <p className="text-sm font-semibold text-foreground">
                      Chưa có giao dịch
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isFundMode
                        ? "Bấm + Góp quỹ hoặc - Chi từ quỹ để cả nhóm cùng theo dõi."
                        : "Bấm + Thêm hóa đơn để chia tiền tự động không cần bấm máy tính."}
                    </p>
                  </div>
                ) : (
                  (detail?.expenses ?? []).map((exp) => {
                    const payer = memberMap.get(exp.paid_by);
                    const catMeta = getTxCategoryMeta(exp.category, "expense");
                    const mySplit = exp.splits.find(
                      (s) => s.user_id === me?.participant_id
                    );
                    const expanded = expandedExpenseId === exp.id;
                    const canDelete =
                      exp.paid_by === me?.participant_id ||
                      activeGroup.my_role === "owner";

                    return (
                      <div
                        key={exp.id}
                        className="rounded-2xl border-2 border-border bg-card px-3 py-2.5 space-y-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedExpenseId((prev) =>
                              prev === exp.id ? null : exp.id
                            )
                          }
                          className="flex w-full items-center justify-between gap-2.5 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-xl text-base",
                                exp.entry_type === "fund_deposit"
                                  ? "bg-[#E8FBF3] dark:bg-emerald-950/60"
                                  : catMeta.softBgClass
                              )}
                            >
                              {exp.entry_type === "fund_deposit"
                                ? "💰"
                                : catMeta.emoji}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-black text-foreground">
                                {exp.title}
                              </p>
                              <p className="truncate text-[11px] font-bold text-muted-foreground">
                                {payer?.is_me
                                  ? "Bạn"
                                  : payer?.full_name ?? "Thành viên"}{" "}
                                {exp.entry_type === "fund_deposit"
                                  ? "đã góp"
                                  : exp.entry_type === "fund_spend"
                                    ? "chi từ quỹ"
                                    : "đã trả"}{" "}
                                · {formatVnShortDay(exp.expense_date)}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p
                              className={cn(
                                "text-sm font-black tabular-nums",
                                exp.entry_type === "fund_deposit"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-foreground"
                              )}
                            >
                              {exp.entry_type === "fund_deposit" ? "+" : ""}
                              {formatShortCompactVnd(exp.total_amount)}
                            </p>
                            {exp.entry_type === "split_bill" && mySplit && (
                              <p className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                                Phần bạn: {formatShortCompactVnd(mySplit.share_amount)}
                              </p>
                            )}
                          </div>
                        </button>

                        {expanded && (
                          <div className="border-t border-border/60 pt-2 space-y-2 text-xs">
                            {exp.splits.length > 0 && (
                              <div className="space-y-1">
                                {exp.splits.map((s) => {
                                  const m = memberMap.get(s.user_id);
                                  return (
                                    <div
                                      key={s.id}
                                      className="flex items-center justify-between font-bold text-muted-foreground"
                                    >
                                      <span>
                                        {m?.is_me
                                          ? `${m.full_name} (Bạn)`
                                          : m?.full_name ?? "Thành viên"}
                                      </span>
                                      <span className="font-black text-foreground tabular-nums">
                                        {formatVND(s.share_amount)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              {exp.entry_type === "split_bill" && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  onClick={() => setSharingExpense(exp)}
                                  className="flex-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                                >
                                  <Camera className="size-3.5" />
                                  Gửi ảnh Zalo
                                </Button>
                              )}

                              {canDelete && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  disabled={deletingExpenseId === exp.id}
                                  onClick={() => void handleDeleteExpense(exp)}
                                  className="flex-1 text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900"
                                >
                                  {deletingExpenseId === exp.id ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="size-3.5" />
                                  )}
                                  Xóa khoản này
                                </Button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : tab === "settle" && detail ? (
              <GroupSettlementsTab
                detail={detail}
                onUpdated={(nextDetail, msg) => {
                  setDetail(nextDetail);
                  onGroupUpdated(nextDetail.group, msg);
                }}
              />
            ) : (
              <GroupMembersTab
                group={activeGroup}
                onGroupUpdated={(updated, msg) => {
                  setDetail((prev) =>
                    prev ? { ...prev, group: updated } : prev
                  );
                  onGroupUpdated(updated, msg);
                }}
                onDetailUpdated={(nextDetail, msg) => {
                  setDetail(nextDetail);
                  onGroupUpdated(nextDetail.group, msg);
                }}
                onGroupRemoved={onGroupRemoved}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {sharingExpense && (() => {
        const payer = memberMap.get(sharingExpense.paid_by);
        const payerName = payer?.full_name ?? "Thành viên";
        const expPayload: Omit<GroupBillCardPayload, "qrRecipient"> = {
          groupName: activeGroup.name,
          subtitle: sharingExpense.title,
          dateLabel: formatDisplayDate(sharingExpense.expense_date),
          totalAmount: sharingExpense.total_amount,
          lines: sharingExpense.splits
            .filter((s) => s.user_id !== sharingExpense.paid_by && s.share_amount > 0)
            .map((s) => {
              const m = memberMap.get(s.user_id);
              return {
                fromName: m?.full_name ?? "Thành viên",
                fromIsGuest: Boolean(m?.is_guest),
                toName: payerName,
                toIsGuest: Boolean(payer?.is_guest),
                amount: s.share_amount,
              };
            }),
        };
        const recipients: GroupBillQrRecipient[] =
          payer && !payer.is_guest
            ? [
                {
                  name: payer.full_name,
                  bankBin: payer.bank_bin,
                  bankAccountNo: payer.bank_account_no,
                  bankAccountName: payer.bank_account_name,
                },
              ]
            : [];
        return (
          <ShareGroupBillDialog
            open={Boolean(sharingExpense)}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setSharingExpense(null);
            }}
            payload={expPayload}
            recipientOptions={recipients}
          />
        );
      })()}

      {addEntryType && (
        <AddGroupExpenseDialog
          open={Boolean(addEntryType)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setAddEntryType(null);
          }}
          group={activeGroup}
          entryType={addEntryType}
          onSaved={(nextDetail) => {
            setDetail(nextDetail);
            onGroupUpdated(
              nextDetail.group,
              addEntryType === "fund_deposit"
                ? "Đã cộng tiền vào Quỹ chung!"
                : addEntryType === "fund_spend"
                  ? "Đã ghi nhận khoản chi từ Quỹ chung!"
                  : "Đã chia hóa đơn và đồng bộ sổ chi tiêu!"
            );
            window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
          }}
        />
      )}
    </>
  );
}
