"use client";

import * as React from "react";
import {
  ChevronRight,
  Landmark,
  Loader2,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const BUDGET_QUICK_PICKS = [
  { amount: 3_000_000, label: "3tr" },
  { amount: 5_000_000, label: "5tr" },
  { amount: 7_000_000, label: "7tr" },
  { amount: 10_000_000, label: "10tr" },
];

interface SettingsProfileBudgetCardProps {
  fullName: string;
  onFullNameChange: (val: string) => void;
  monthlyBudget: string;
  onMonthlyBudgetChange: (val: string) => void;
  bankBin: string;
  onBankBinChange: (val: string) => void;
  bankAccountNo: string;
  onBankAccountNoChange: (val: string) => void;
  bankAccountName: string;
  onBankAccountNameChange: (val: string) => void;
  saving: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function SettingsProfileBudgetCard({
  fullName,
  onFullNameChange,
  monthlyBudget,
  onMonthlyBudgetChange,
  bankBin,
  onBankBinChange,
  bankAccountNo,
  onBankAccountNoChange,
  bankAccountName,
  onBankAccountNameChange,
  saving,
  onSubmit,
}: SettingsProfileBudgetCardProps) {
  const hasBankConfigured = Boolean(bankAccountNo.trim());
  const [bankOpen, setBankOpen] = React.useState<boolean>(hasBankConfigured);

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex size-8 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Wallet className="size-4" />
            </span>
            <span>Tên &amp; Ngân sách</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Tên của bạn */}
          <div className="space-y-1.5">
            <Label
              htmlFor="settings-fullname"
              className="flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground"
            >
              <User className="size-3.5" />
              Tên của bạn
            </Label>
            <Input
              id="settings-fullname"
              autoComplete="off"
              placeholder="Nguyễn Minh Anh"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
            />
          </div>

          {/* Ngân sách tháng này */}
          <div className="space-y-1.5">
            <Label
              htmlFor="settings-budget"
              className="text-xs font-extrabold text-muted-foreground"
            >
              Ngân sách tháng này (đ)
            </Label>
            <MoneyInput
              id="settings-budget"
              value={monthlyBudget}
              onValueChange={onMonthlyBudgetChange}
              className="font-extrabold tabular-nums"
              required
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {BUDGET_QUICK_PICKS.map((pick) => {
                const selected = Number(monthlyBudget) === pick.amount;
                return (
                  <button
                    key={pick.amount}
                    type="button"
                    onClick={() => onMonthlyBudgetChange(String(pick.amount))}
                    className={cn(
                      "min-h-9 rounded-full border-2 border-b-3 px-3.5 py-1 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-0 cursor-pointer",
                      selected
                        ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                        : "border-border border-b-[#DCD3C4] bg-muted/40 text-foreground hover:bg-muted dark:border-b-[#151A24]"
                    )}
                  >
                    {pick.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tài khoản nhận VietQR thu gọn (mặc định đóng nếu chưa nhập số tài khoản) */}
          <div className="rounded-2xl border-2 border-border bg-muted/25">
            <button
              type="button"
              aria-expanded={bankOpen}
              onClick={() => setBankOpen((prev) => !prev)}
              className="flex min-h-12 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/60 dark:text-sky-300">
                  <Landmark className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-foreground">
                    Tài khoản nhận VietQR
                  </p>
                  <p className="truncate text-[11px] font-bold text-muted-foreground">
                    {hasBankConfigured
                      ? `${bankBin ? getBankShortName(bankBin) : "Ngân hàng"} · ${bankAccountNo}`
                      : "Không bắt buộc · Chạm để thêm khi cần chia bill"}
                  </p>
                </div>
              </div>

              <ChevronRight
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                  bankOpen && "rotate-90"
                )}
              />
            </button>

            <p className="flex items-start gap-1.5 border-t border-border/60 px-3.5 py-2 text-[11px] font-semibold leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
              <span>
                Không bắt buộc · Chỉ dùng để tạo mã QR cho bạn bè quét trả tiền
                khi chia hóa đơn Nhóm hoặc nhắc nợ — TingVí không bao giờ truy
                cập hay trừ tiền tài khoản của bạn.
              </span>
            </p>

            {bankOpen && (
              <div className="space-y-3 border-t-2 border-border/70 px-3.5 py-3">
                <div className="space-y-1">
                  <Label className="text-xs font-extrabold text-muted-foreground">
                    Ngân hàng
                  </Label>
                  <Select
                    value={bankBin}
                    onValueChange={(value) => onBankBinChange(value ?? "")}
                  >
                    <SelectTrigger className="w-full rounded-2xl border-2">
                      <SelectValue placeholder="Chọn ngân hàng của bạn">
                        {bankBin
                          ? `${getBankShortName(bankBin)} — ${bankBin}`
                          : undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {VIETNAM_BANKS.map((bank) => (
                        <SelectItem key={bank.bin} value={bank.bin}>
                          {bank.shortName} — {bank.bin}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label
                      htmlFor="settings-bank-no"
                      className="text-xs font-extrabold text-muted-foreground"
                    >
                      Số tài khoản
                    </Label>
                    <Input
                      id="settings-bank-no"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0123456789"
                      value={bankAccountNo}
                      onChange={(e) => onBankAccountNoChange(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="settings-bank-name"
                      className="text-xs font-extrabold text-muted-foreground"
                    >
                      Tên chủ tài khoản
                    </Label>
                    <Input
                      id="settings-bank-name"
                      autoComplete="off"
                      placeholder="NGUYEN MINH ANH"
                      value={bankAccountName}
                      onChange={(e) => onBankAccountNameChange(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <Button type="submit" size="lg" disabled={saving} className="w-full">
            {saving && <Loader2 className="size-4 animate-spin" />}
            Lưu thay đổi
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
