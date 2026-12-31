import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Database,
  FileText,
  Lock,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { TingViLogo } from "@/components/brand/tingvi-mascot";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Chính sách bảo mật",
  description:
    "Chính sách bảo mật minh bạch của TingVí — cách dữ liệu lịch hóa đơn, thông báo và tài khoản của bạn được lưu trữ và bảo vệ.",
};

const PRIVACY_SECTIONS = [
  {
    icon: Database,
    title: "1. Dữ liệu TingVí lưu trữ",
    accent: "text-emerald-600 dark:text-emerald-400",
    points: [
      "Thông tin tài khoản cơ bản: địa chỉ email, tên hiển thị và ảnh đại diện (nếu bạn đăng nhập bằng Google OAuth).",
      "Dữ liệu chi tiêu do bạn tự nhập: danh sách khoản chi định kỳ, gói đăng ký, gói dùng thử (Free Trial), hạn mức ví tháng và lịch sử các lần bạn bấm \"Đã đóng\".",
      "Thông tin tạo mã VietQR (tùy chọn): mã ngân hàng, số tài khoản và tên chủ tài khoản do bạn chủ động điền để tạo ảnh QR chia tiền với bạn bè.",
      "Cấu hình thông báo: khung giờ nhận chuông nhắc, trạng thái bật/tắt Email và khóa đăng ký Web Push của trình duyệt (khi bạn chủ động cho phép).",
    ],
  },
  {
    icon: Lock,
    title: "2. Cam kết an toàn tài chính tuyệt đối",
    accent: "text-pink-600 dark:text-pink-400",
    points: [
      "TingVí tuyệt đối KHÔNG yêu cầu và KHÔNG lưu mật khẩu ngân hàng, mã PIN, mã OTP, số thẻ thanh toán hay thông tin đăng nhập ví điện tử.",
      "TingVí KHÔNG kết nối trực tiếp vào tài khoản ngân hàng và KHÔNG có khả năng tự động trừ tiền hay thực hiện giao dịch thay bạn.",
      "Mã VietQR được tạo ra chỉ chứa thông tin nhận tiền để bạn bè quét trên ứng dụng ngân hàng của họ.",
    ],
  },
  {
    icon: ShieldCheck,
    title: "3. Cách dữ liệu của bạn được bảo vệ",
    accent: "text-sky-600 dark:text-sky-400",
    points: [
      "Toàn bộ dữ liệu được lưu trữ bảo mật trên Supabase và bảo vệ bằng cơ chế phân quyền theo từng dòng dữ liệu (Row Level Security — RLS).",
      "Chỉ tài khoản đã đăng nhập của chính bạn mới có quyền xem, chỉnh sửa hoặc xóa các khoản chi và lịch sử thanh toán của mình.",
      "TingVí không bán, cho thuê hay chia sẻ dữ liệu cá nhân của bạn cho bên thứ ba vì mục đích quảng cáo.",
    ],
  },
  {
    icon: Bell,
    title: "4. Mục đích sử dụng dữ liệu",
    accent: "text-amber-600 dark:text-amber-400",
    points: [
      "Hiển thị Trang chủ đếm ngược, thanh Cần đóng tháng này, lịch tháng và biểu đồ lịch sử chi tiêu cá nhân.",
      "Gửi thông báo nhắc hạn tự động qua Web Push và/hoặc Email theo đúng khung giờ bạn lựa chọn.",
      "Hỗ trợ tạo thẻ chia tiền VietQR và xuất file sao lưu CSV/JSON cho riêng bạn.",
    ],
  },
  {
    icon: Trash2,
    title: "5. Quyền kiểm soát & Xóa toàn bộ dữ liệu",
    accent: "text-rose-600 dark:text-rose-400",
    points: [
      "Bạn có thể tải về toàn bộ dữ liệu cá nhân dưới dạng CSV hoặc JSON bất cứ lúc nào trong mục Cài đặt.",
      "Bạn có toàn quyền xóa vĩnh viễn tài khoản cùng toàn bộ hóa đơn, lịch sử thanh toán, cấu hình VietQR và nhật ký thông báo ngay trong mục Cài đặt → Vùng nguy hiểm.",
      "Sau khi xác nhận xóa, dữ liệu sẽ bị gỡ hoàn toàn khỏi hệ thống và không thể khôi phục.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-background">
      <header className="sticky top-0 z-30 border-b-2 bg-background/95 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:px-6">
        <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-2">
          <Link
            href="/"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="size-4" />
            <span>Quay lại TingVí</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/" className="hidden sm:inline-flex">
              <TingViLogo size="sm" />
            </Link>
            <ThemeQuickToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 pb-[calc(3rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-8">
        {/* Hero */}
        <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-card to-pink-50/40 p-5 sm:p-6 dark:border-emerald-900/60 dark:from-emerald-950/30 dark:via-card dark:to-pink-950/20">
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-200 bg-white px-3 py-1 text-xs font-extrabold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ShieldCheck className="size-3.5" />
            <span>Minh bạch &amp; Riêng tư</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Chính sách bảo mật TingVí
          </h1>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-muted-foreground">
            TingVí tôn trọng tuyệt đối quyền riêng tư tài chính của bạn. Trang này giải thích rõ ràng, dễ hiểu những gì TingVí lưu trữ và cách dữ liệu của bạn được bảo vệ.
          </p>
        </div>

        {/* Các mục chính */}
        <div className="space-y-4">
          {PRIVACY_SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <Card key={section.title}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base sm:text-lg font-black">
                    <Icon className={`size-5 shrink-0 ${section.accent}`} />
                    <span>{section.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm font-medium leading-relaxed text-muted-foreground">
                    {section.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Liên kết chân trang */}
        <footer className="flex flex-col items-center justify-between gap-3 rounded-2xl border-2 bg-muted/30 p-4 text-xs font-bold text-muted-foreground sm:flex-row">
          <span>TingVí — Nhắc kịp hạn, ví luôn an toàn</span>
          <div className="flex items-center gap-3">
            <Link
              href="/terms"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <FileText className="size-3.5" />
              Xem Điều khoản sử dụng
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
