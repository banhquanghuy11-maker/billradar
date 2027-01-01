import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  signAdminOrderToken,
  verifyAdminOrderToken,
} from "@/src/lib/admin-action-token";
import { formatVND } from "@/src/lib/billing-date";
import { resolveOrderPlan } from "@/src/lib/pro-plans";
import { PRO_ORDER_STATUS_LABELS, normalizeProOrderStatus } from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";
import { TingViLogo, TingViMascot } from "@/components/brand/tingvi-mascot";
import { QuickActionCard } from "@/components/pro/quick-action-card";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Duyệt nhanh đơn TingVí Pro",
  robots: { index: false, follow: false },
};

function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-background">
      <header className="flex items-center justify-between gap-2 border-b-2 px-4 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3">
        <TingViLogo size="sm" />
        <ThemeQuickToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}

function ErrorCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-b-4 border-rose-200 bg-card p-6 text-center dark:border-rose-900/70">
      <div className="relative">
        <TingViMascot className="size-20" />
        <span className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-card">
          <ShieldAlert className="size-4" />
        </span>
      </div>
      <div className="space-y-1.5">
        <h1 className="text-lg font-black text-foreground">{title}</h1>
        <p className="text-sm font-semibold leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <Link href="/admin?tab=pro" className={buttonVariants({ size: "lg", className: "w-full" })}>
        Mở Trang Quản trị
      </Link>
    </div>
  );
}

/**
 * Trang xác nhận Duyệt nhanh đơn TingVí Pro mở từ email Admin.
 * GET tuyệt đối KHÔNG thay đổi dữ liệu (chống bot quét link của Gmail) — chỉ thao tác khi Admin bấm nút (POST).
 */
export default async function ProQuickActionPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : null;
  const verified = verifyAdminOrderToken(token);

  if (!verified.valid || !uuidSchema.safeParse(verified.payload.orderId).success) {
    return (
      <PageShell>
        <ErrorCard
          title="Liên kết duyệt nhanh không hợp lệ hoặc đã hết hạn"
          description={
            !verified.valid && verified.reason === "expired"
              ? "Liên kết này chỉ có hiệu lực trong 72 giờ. Vui lòng mở Trang Quản trị để xử lý đơn."
              : "Chữ ký bảo mật không khớp. Vui lòng mở Trang Quản trị để kiểm tra đơn."
          }
        />
      </PageShell>
    );
  }

  const { orderId, action } = verified.payload;

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return (
      <PageShell>
        <ErrorCard
          title="Máy chủ chưa sẵn sàng"
          description="Thiếu cấu hình SUPABASE_SERVICE_ROLE_KEY trên máy chủ."
        />
      </PageShell>
    );
  }

  const { data: order } = await admin
    .from("pro_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) {
    return (
      <PageShell>
        <ErrorCard
          title="Không tìm thấy đơn nâng cấp"
          description="Đơn này có thể đã bị xóa cùng tài khoản người mua."
        />
      </PageShell>
    );
  }

  const [profileRes, authUserRes] = await Promise.all([
    admin
      .from("profiles")
      .select("display_name, full_name")
      .eq("id", order.user_id)
      .maybeSingle(),
    admin.auth.admin.getUserById(order.user_id).catch(() => null),
  ]);

  const buyerEmail = authUserRes?.data.user?.email ?? "Không xác định";
  const buyerName =
    profileRes.data?.display_name?.trim() ||
    profileRes.data?.full_name?.trim() ||
    "Người dùng TingVí";

  const plan = resolveOrderPlan({
    plan_type: order.plan_type,
    plan_code: order.plan_code,
  });
  const status = normalizeProOrderStatus(order.status);
  const isProcessed = status === "approved" || status === "rejected";

  if (isProcessed) {
    const approved = status === "approved";
    return (
      <PageShell>
        <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-b-4 bg-card p-6 text-center">
          <span
            className={
              approved
                ? "flex size-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm"
                : "flex size-16 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm"
            }
          >
            {approved ? <CheckCircle2 className="size-9" /> : <XCircle className="size-9" />}
          </span>
          <div className="space-y-1">
            <h1 className="text-lg font-black text-foreground">
              Đơn đã được xử lý: {PRO_ORDER_STATUS_LABELS[status]}
            </h1>
            <p className="font-mono text-sm font-black text-pink-600 dark:text-pink-400">
              {order.transfer_code}
            </p>
            <p className="text-xs font-semibold text-muted-foreground">
              {buyerName} ({buyerEmail}) · {formatVND(Number(order.amount))}
            </p>
            <p className="text-xs font-semibold text-muted-foreground">
              Xử lý lúc {formatVnDateTime(order.approved_at ?? order.updated_at)}
            </p>
            {order.admin_note && (
              <p className="text-xs font-bold text-muted-foreground">Ghi chú: {order.admin_note}</p>
            )}
          </div>
          <Link
            href="/admin?tab=pro"
            className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
          >
            Mở Trang Quản trị
          </Link>
        </div>
      </PageShell>
    );
  }

  // Người giữ token duyệt hợp lệ được cấp kèm link từ chối có chữ ký riêng (cùng thời hạn còn lại)
  let rejectHref: string | null = null;
  if (action === "approve") {
    const remainingHours = Math.max(
      0.1,
      (verified.payload.exp * 1000 - Date.now()) / 3_600_000
    );
    try {
      rejectHref = `/pro/quick-action?token=${encodeURIComponent(
        signAdminOrderToken({ orderId, action: "reject", ttlHours: remainingHours })
      )}`;
    } catch {
      rejectHref = null;
    }
  }

  return (
    <PageShell>
      <QuickActionCard
        token={token!}
        action={action}
        rejectHref={rejectHref}
        order={{
          transferCode: order.transfer_code,
          amount: Number(order.amount),
          planName: plan?.name ?? order.plan_code,
          buyerName,
          buyerEmail,
          statusLabel: PRO_ORDER_STATUS_LABELS[status],
          createdAtLabel: formatVnDateTime(order.created_at),
        }}
      />
    </PageShell>
  );
}
