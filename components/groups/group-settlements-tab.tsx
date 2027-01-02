"use client";

import * as React from "react";
import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  Send,
  X,
} from "lucide-react";
import {
  formatDisplayDate,
  formatVND,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type {
  GroupBillCardPayload,
  GroupBillQrRecipient,
} from "@/src/lib/group-bill-card-generator";
import type {
  GroupDetailPayload,
  GroupMemberDTO,
  GroupSettlementDTO,
} from "@/src/lib/groups";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Button } from "@/components/ui/button";
import { SettlementQrDialog } from "./settlement-qr-dialog";
import { ShareGroupBillDialog } from "./share-group-bill-dialog";

interface GroupSettlementsTabProps {
  detail: GroupDetailPayload;
  onUpdated: (detail: GroupDetailPayload, toastText: string) => void;
}

export function GroupSettlementsTab({
  detail,
  onUpdated,
}: GroupSettlementsTabProps) {
  const { group, expenses, simplifiedDebts, settlements } = detail;
  const memberMap = React.useMemo(
    () => new Map(group.members.map((m) => [m.participant_id, m])),
    [group.members]
  );
  const me = React.useMemo(
    () => group.members.find((m) => m.is_me) ?? null,
    [group.members]
  );

  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [qrState, setQrState] = React.useState<{
    recipient: GroupMemberDTO;
    amount: number;
  } | null>(null);
  const [shareOpen, setShareOpen] = React.useState(false);

  async function handleMarkTransferred(
    fromParticipantId: string,
    toParticipantId: string,
    amount: number,
    involvesGuest = false
  ) {
    const key = `send-${fromParticipantId}-${toParticipantId}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      const res = await fetch(`/api/groups/${group.id}/settlements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_participant_id: fromParticipantId,
          to_participant_id: toParticipantId,
          amount,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.detail) {
        playCoinTing();
        triggerSparkleBurst();
        onUpdated(
          json.detail as GroupDetailPayload,
          involvesGuest || json.autoConfirmed
            ? `Đã chốt xong khoản ${formatShortCompactVnd(amount)}!`
            : "Đã gửi báo chuyển tiền! Đang chờ đối phương xác nhận."
        );
      } else {
        console.error("[GroupSettlementsTab] mark transferred error:", json);
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: {
              text: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa gửi được xác nhận chuyển tiền, bạn thử lại nhé."
              ),
            },
          })
        );
      }
    } catch (err) {
      console.error("[GroupSettlementsTab] mark transferred network error:", err);
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text: toFriendlyErrorMessage(
              err,
              "Chưa gửi được xác nhận chuyển tiền, bạn thử lại nhé."
            ),
          },
        })
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleResolveSettlement(
    st: GroupSettlementDTO,
    status: "confirmed" | "rejected"
  ) {
    if (busyKey) return;
    setBusyKey(st.id);
    try {
      const res = await fetch(`/api/groups/${group.id}/settlements/${st.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.detail) {
        if (status === "confirmed") {
          playCoinTing();
          triggerSparkleBurst();
        }
        onUpdated(
          json.detail as GroupDetailPayload,
          status === "confirmed"
            ? `Đã chốt xong khoản ${formatShortCompactVnd(st.amount)}!`
            : "Đã báo chưa nhận được khoản chuyển."
        );
      } else {
        console.error("[GroupSettlementsTab] resolve settlement error:", json);
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: {
              text: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa cập nhật được xác nhận, bạn thử lại nhé."
              ),
            },
          })
        );
      }
    } catch (err) {
      console.error("[GroupSettlementsTab] resolve settlement network error:", err);
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text: toFriendlyErrorMessage(
              err,
              "Chưa cập nhật được xác nhận, bạn thử lại nhé."
            ),
          },
        })
      );
    } finally {
      setBusyKey(null);
    }
  }

  // =========================================================================
  // CHẾ ĐỘ QUỸ CHUNG (`fund`): THỐNG KÊ QUỸ
  // =========================================================================
  if (group.group_mode === "fund") {
    const totalDeposits = expenses
      .filter((e) => e.entry_type === "fund_deposit")
      .reduce((s, e) => s + e.total_amount, 0);
    const totalSpends = expenses
      .filter((e) => e.entry_type === "fund_spend")
      .reduce((s, e) => s + e.total_amount, 0);

    const contributedByMember = new Map<string, number>();
    for (const e of expenses) {
      if (e.entry_type !== "fund_deposit") continue;
      contributedByMember.set(
        e.paid_by,
        (contributedByMember.get(e.paid_by) ?? 0) + e.total_amount
      );
    }
    const maxContrib = Math.max(1, ...Array.from(contributedByMember.values()));

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
            <p className="text-[11px] font-medium text-muted-foreground">
              Tổng đã góp quỹ
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              +{formatShortCompactVnd(totalDeposits)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
            <p className="text-[11px] font-medium text-muted-foreground">
              Tổng đã chi từ quỹ
            </p>
            <p className="mt-1 text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              -{formatShortCompactVnd(totalSpends)}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] space-y-2.5 dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
          <p className="text-xs font-black text-foreground">
            Đóng góp theo thành viên
          </p>
          {group.members.map((m) => {
            const contributed = contributedByMember.get(m.participant_id) ?? 0;
            const pct =
              contributed > 0
                ? Math.max(8, Math.round((contributed / maxContrib) * 100))
                : 0;
            return (
              <div key={m.participant_id} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="truncate">
                    {m.is_me ? `${m.full_name} (Bạn)` : m.full_name}
                  </span>
                  <span className="tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatVND(contributed)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // CHẾ ĐỘ CHIA TIỀN (`split`): BẢNG CẤN TRỪ TỐI GIẢN + XÁC NHẬN 2 CHIỀU + 1 CHẠM KHÁCH
  // =========================================================================
  const myPid = me?.participant_id ?? "";
  const pendingIncoming = settlements.filter(
    (s) => s.status === "pending" && s.to_user_id === myPid
  );
  const pendingOutgoing = settlements.filter(
    (s) => s.status === "pending" && s.from_user_id === myPid
  );

  const totalGroupSplitSpend = expenses
    .filter((e) => e.entry_type === "split_bill")
    .reduce((sum, e) => sum + e.total_amount, 0);

  const shareBillPayload: Omit<GroupBillCardPayload, "qrRecipient"> = {
    groupName: group.name,
    subtitle: "Tổng kết chia tiền",
    dateLabel: formatDisplayDate(getTodayInHoChiMinh()),
    totalAmount: totalGroupSplitSpend,
    lines: simplifiedDebts.transfers.map((tr) => {
      const fromM = memberMap.get(tr.from_user_id);
      const toM = memberMap.get(tr.to_user_id);
      return {
        fromName: fromM?.full_name ?? "Thành viên",
        fromIsGuest: Boolean(fromM?.is_guest),
        toName: toM?.full_name ?? "Thành viên",
        toIsGuest: Boolean(toM?.is_guest),
        amount: tr.amount,
      };
    }),
  };

  const creditorIds = Array.from(
    new Set(simplifiedDebts.transfers.map((tr) => tr.to_user_id))
  );
  const shareQrRecipients: GroupBillQrRecipient[] = [];
  for (const cid of creditorIds) {
    const m = memberMap.get(cid);
    if (!m || m.is_guest) continue;
    shareQrRecipients.push({
      name: m.full_name,
      bankBin: m.bank_bin,
      bankAccountNo: m.bank_account_no,
      bankAccountName: m.bank_account_name,
    });
  }
  if (shareQrRecipients.length === 0 && me) {
    shareQrRecipients.push({
      name: me.full_name,
      bankBin: me.bank_bin,
      bankAccountNo: me.bank_account_no,
      bankAccountName: me.bank_account_name,
    });
  }

  return (
    <div className="space-y-3">
      {/* Nút nổi bật xuất ảnh chốt bill kèm VietQR gửi thẳng Zalo */}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setShareOpen(true)}
        className="w-full border-emerald-300 bg-[#E8FBF3]/60 text-emerald-800 hover:bg-[#E8FBF3] font-black dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
      >
        <Camera className="size-4 text-emerald-600 dark:text-emerald-400" />
        <span>Gửi ảnh chốt bill Zalo</span>
      </Button>
      {/* 1. Thẻ nổi bật trên cùng nếu có người vừa báo "Đã chuyển" cho bạn */}
      {pendingIncoming.map((st) => {
        const sender = memberMap.get(st.from_user_id);
        return (
          <div
            key={st.id}
            className="rounded-2xl border-2 border-amber-300 bg-[#FEF3C7]/75 p-3 space-y-2.5 dark:border-amber-700 dark:bg-amber-950/45"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <p className="font-black text-foreground">
                🔔 {sender?.full_name ?? "Thành viên"} báo đã chuyển{" "}
                <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatVND(st.amount)}
                </span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="xs"
                disabled={busyKey === st.id}
                onClick={() => void handleResolveSettlement(st, "confirmed")}
              >
                {busyKey === st.id ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Check className="size-3.5" />
                )}
                Xác nhận đã nhận
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={busyKey === st.id}
                onClick={() => void handleResolveSettlement(st, "rejected")}
              >
                <X className="size-3.5" />
                Chưa thấy
              </Button>
            </div>
          </div>
        );
      })}

      {/* 2. Danh sách lệnh cấn trừ tối giản */}
      {simplifiedDebts.transfers.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 px-4 py-6 text-center dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            Cả nhóm đã sòng phẳng
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Không còn khoản nợ chéo nào cần chuyển.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {simplifiedDebts.transfers.map((tr) => {
            const fromM = memberMap.get(tr.from_user_id);
            const toM = memberMap.get(tr.to_user_id);
            const isMyDebt = tr.from_user_id === myPid;
            const isMyCredit = tr.to_user_id === myPid;
            const involvesGuest = Boolean(fromM?.is_guest || toM?.is_guest);
            const alreadyPending = pendingOutgoing.some(
              (p) => p.to_user_id === tr.to_user_id
            );
            const busySendKey = `send-${tr.from_user_id}-${tr.to_user_id}`;

            return (
              <div
                key={`${tr.from_user_id}-${tr.to_user_id}`}
                className="rounded-2xl border-2 border-border bg-card p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm font-black">
                    <span className="truncate">
                      {isMyDebt
                        ? "Bạn"
                        : fromM?.is_guest
                          ? `${fromM.full_name} (Khách)`
                          : fromM?.full_name ?? "Thành viên"}
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">
                      {isMyCredit
                        ? "Bạn"
                        : toM?.is_guest
                          ? `${toM.full_name} (Khách)`
                          : toM?.full_name ?? "Thành viên"}
                    </span>
                  </div>
                  <span
                    className={
                      isMyCredit
                        ? "shrink-0 text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums"
                        : "shrink-0 text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums"
                    }
                  >
                    {formatVND(tr.amount)}
                  </span>
                </div>

                {involvesGuest ? (
                  <Button
                    type="button"
                    size="xs"
                    disabled={busyKey === busySendKey}
                    onClick={() =>
                      void handleMarkTransferred(
                        tr.from_user_id,
                        tr.to_user_id,
                        tr.amount,
                        true
                      )
                    }
                    className="w-full"
                  >
                    {busyKey === busySendKey ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-3.5" />
                    )}
                    <span>
                      {fromM?.is_guest
                        ? "Đánh dấu đã thu"
                        : "Đánh dấu đã trả"}
                    </span>
                  </Button>
                ) : (
                  isMyDebt &&
                  toM && (
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          setQrState({ recipient: toM, amount: tr.amount })
                        }
                      >
                        <QrCode className="size-3.5 text-emerald-600" />
                        Quét QR
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        disabled={alreadyPending || busyKey === busySendKey}
                        onClick={() =>
                          void handleMarkTransferred(
                            tr.from_user_id,
                            tr.to_user_id,
                            tr.amount,
                            false
                          )
                        }
                      >
                        {busyKey === busySendKey ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : alreadyPending ? (
                          <Clock className="size-3.5" />
                        ) : (
                          <Send className="size-3.5" />
                        )}
                        {alreadyPending ? "Chờ xác nhận" : "Đã chuyển"}
                      </Button>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* VietQR modal chuyển trả trực tiếp */}
      <SettlementQrDialog
        open={Boolean(qrState)}
        onOpenChange={(open) => {
          if (!open) setQrState(null);
        }}
        groupName={group.name}
        recipient={qrState?.recipient ?? null}
        amount={qrState?.amount ?? 0}
        onMarkTransferred={
          qrState && me
            ? () =>
                void handleMarkTransferred(
                  me.participant_id,
                  qrState.recipient.participant_id,
                  qrState.amount,
                  Boolean(qrState.recipient.is_guest)
                )
            : undefined
        }
      />

      {/* Modal Xuất ảnh chốt bill kèm mã VietQR gửi Zalo */}
      <ShareGroupBillDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        payload={shareBillPayload}
        recipientOptions={shareQrRecipients}
      />
    </div>
  );
}
