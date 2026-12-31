import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  FileText,
  QrCode,
  ShieldCheck,
  UserX,
} from "lucide-react";
import { TingViLogo } from "@/components/brand/tingvi-mascot";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng",
  description:
    "Điều khoản sử dụng ứng dụng TingVí — phạm vi nhắc lịch thanh toán định kỳ, chia bill VietQR và trách nhiệm đối chiếu giao dịch thực tế.",
};

const TERMS_SECTIONS = [
  {
    icon: CheckCircle2,
    title: "1. Phạm vi cung cấp dịch vụ",
    accent: "text-emerald-600 dark:text-emerald-400",
    points: [
      "TingVí là ứng dụng hỗ trợ cá nhân và nhóm bạn/ở ghép ghi chép lịch thanh toán định kỳ (tiền phòng, điện nước, 4G/Wifi, gói đăng ký), đếm ngược gói dùng thử (Free Trial) và chia tiền nhóm.",
      "TingVí không phải là ngân hàng, tổ chức trung gian thanh toán hay ví điện tử, và không tham gia trực tiếp vào bất kỳ giao dịch chuyển tiền nào.",
    ],
  },
  {
    icon: AlertTriangle,
    title: "2. Tự kiểm tra giao dịch thực tế",
    accent: "text-amber-600 dark:text-amber-400",
    points: [
      "Mọi lịch nhắc, đếm ngược ngày đến hạn và con số tổng hợp trên TingVí mang tính chất tham khảo và hỗ trợ ghi nhớ dựa trên dữ liệu bạn đã nhập.",
      "Bạn có trách nhiệm tự kiểm tra ngày trừ tiền, số tiền thực tế và xác nhận hủy gói dịch vụ trực tiếp với ngân hàng, ví điện tử hoặc nhà cung cấp dịch vụ (Apple, Google, Netflix, Spotify, nhà mạng, chủ trọ...).",
      "Việc bấm \"Đã đóng\" hoặc \"Đã hủy\" trong TingVí chỉ cập nhật trạng thái theo dõi trên ứng dụng, KHÔNG tự động thanh toán hay tự động hủy đăng ký tại nhà cung cấp.",
    ],
  },
  {
    icon: QrCode,
    title: "3. Chia bill & Mã VietQR",
    accent: "text-pink-600 dark:text-pink-400",
    points: [
      "Ảnh mã VietQR được sinh tự động theo mã ngân hàng, số tài khoản và tên chủ tài khoản do bạn tự cấu hình trong phần Cài đặt.",
      "Trước khi thực hiện chuyển khoản, cả người tạo mã và người quét mã cần đối chiếu kỹ tên người nhận, số tài khoản và số tiền hiển thị trên ứng dụng ngân hàng.",
    ],
  },
  {
    icon: BellRing,
    title: "4. Thông báo nhắc hạn (Web Push & Email)",
    accent: "text-sky-600 dark:text-sky-400",
    points: [
      "TingVí nỗ lực gửi thông báo nhắc hạn đúng khung giờ bạn chọn, tuy nhiên tốc độ và khả năng nhận thông báo có thể phụ thuộc vào kết nối mạng, cài đặt tiết kiệm pin của điện thoại, chính sách trình duyệt (đặc biệt trên iOS PWA) hoặc bộ lọc thư rác của hộp thư Email.",
      "Để hạn chế bỏ sót các gói dùng thử có phí cao, bạn nên kiểm tra nhanh màn hình Radar định kỳ.",
    ],
  },
  {
    icon: UserX,
    title: "5. Tài khoản & Chấm dứt sử dụng",
    accent: "text-rose-600 dark:text-rose-400",
    points: [
      "Bạn chịu trách nhiệm bảo mật tài khoản đăng nhập của mình và cam kết sử dụng TingVí cho mục đích hợp pháp.",
      "Bạn có thể ngừng sử dụng và tự xóa vĩnh viễn tài khoản cùng toàn bộ dữ liệu bất cứ lúc nào trong mục Cài đặt → Vùng nguy hiểm.",
    ],
  },
];

export default function TermsPage() {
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
        <div className="rounded-3xl border-2 border-pink-200 bg-gradient-to-br from-pink-50/85 via-card to-emerald-50/40 p-5 sm:p-6 dark:border-pink-900/60 dark:from-pink-950/30 dark:via-card dark:to-emerald-950/20">
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-pink-200 bg-white px-3 py-1 text-xs font-extrabold text-pink-700 dark:border-pink-800 dark:bg-pink-950/60 dark:text-pink-300">
            <FileText className="size-3.5" />
            <span>Rõ ràng &amp; Dễ hiểu</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Điều khoản sử dụng TingVí
          </h1>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-muted-foreground">
            Khi sử dụng TingVí, bạn đồng ý với các nguyên tắc đơn giản dưới đây nhằm đảm bảo trải nghiệm an toàn, rõ ràng cho việc quản lý chi tiêu cá nhân và nhóm.
          </p>
        </div>

        {/* Các mục chính */}
        <div className="space-y-4">
          {TERMS_SECTIONS.map((section) => {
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
              href="/privacy"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <ShieldCheck className="size-3.5" />
              Xem Chính sách bảo mật
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
