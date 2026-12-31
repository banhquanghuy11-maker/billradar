# SPEC.md — BillRadar (Radar Tiền Định Kỳ & Gia Hạn cho Sinh Viên / Người Trẻ)

## 1. Tổng quan & Mục tiêu
BillRadar là ứng dụng web Mobile-First (PWA) giúp sinh viên và người trẻ tại Việt Nam quản lý các khoản chi cố định (tiền trọ, điện nước, 4G, gửi xe), gói đăng ký chung (Spotify, YouTube, Netflix, AI) và chặn trừ tiền oan từ các gói dùng thử (Free Trial).

## 2. Tech Stack Bắt Buộc
- Framework: Next.js 15 (App Router, TypeScript, `output: "standalone"` trong `next.config.ts`)
- UI: Tailwind CSS, shadcn/ui, lucide-react, Recharts
- Database & Auth: Supabase (PostgreSQL + Auth + RLS)
- Validation: Zod
- Notifications: `web-push` (VAPID) + `resend` (Email)
- Testing: Vitest (Unit/Integration) + Playwright (E2E)
- Deployment: Docker (Multi-stage), GitHub Actions CI/CD + Cron

## 3. Quy tắc nghiệp vụ cốt lõi (Business Rules)
1. **Múi giờ chuẩn:** Toàn bộ phép tính ngày đến hạn dùng múi giờ `Asia/Ho_Chi_Minh` (UTC+7).
2. **Tịnh tiến ngày đến hạn (`next_due_date`):**
   - Lưu `anchor_day` (1..31). Khi chu kỳ là `monthly`, nếu `anchor_day = 31`: `31/01` -> `28/02` (hoặc `29/02` năm nhuận) -> kỳ tiếp theo tự phục hồi về `31/03`.
   - Hỗ trợ chu kỳ: `weekly`, `monthly`, `quarterly`, `yearly`, `custom_days`.
3. **Chia tiền & Phần cá nhân (Split Bill):**
   - `split_count` mặc định là `1`.
   - `my_share = Math.round(amount / split_count)`.
   - Mọi thống kê Monthly Burn và thanh "An toàn ví" phải tính dựa trên `my_share` (phần thực sự user phải bỏ ra), đồng thời hiển thị thêm tổng số tiền cần thu lại từ người ở ghép/dùng chung (`amount - my_share`).
4. **Hóa đơn biến động (`is_variable_amount`):**
   - Khi user bấm "Đã đóng", mở dialog cho phép xác nhận hoặc sửa `paid_amount` thực tế kỳ này (mặc định là `amount`). Sau khi lưu vào `payment_logs`, cập nhật `next_due_date` sang kỳ mới.
5. **Tạo mã VietQR đòi tiền bạn bè (Không cần API trả phí):**
   - Nếu user đã cấu hình thông tin ngân hàng trong `profiles` (`bank_bin`, `bank_account_no`, `bank_account_name`), tạo ảnh QR trực tiếp bằng URL chuẩn:
     `https://img.vietqr.io/image/${bank_bin}-${bank_account_no}-compact2.png?amount=${perPersonAmount}&addInfo=${encodeURIComponent(note)}&accountName=${encodeURIComponent(bank_account_name)}`
6. **Phân tầng cảnh báo Radar:**
   - Overdue (Đỏ đậm): `days_left < 0`
   - Urgent (Đỏ): `0 <= days_left <= 2` (ưu tiên nổi bật nếu `item_type === 'trial'`)
   - Upcoming (Vàng): `3 <= days_left <= 7`
   - Safe (Xanh): `days_left > 7`
7. **Chuẩn hóa chi phí tháng (Monthly Normalized Burn):**
   - Tính trên các khoản `status = 'active'` và `item_type !== 'trial'` bằng `my_share`:
     - `weekly`: `my_share * 52 / 12`
     - `monthly`: `my_share`
     - `quarterly`: `my_share / 3`
     - `yearly`: `my_share / 12`
     - `custom_days`: `my_share * 30 / custom_interval_days`
   - **Survival Meter:** So sánh `monthly_burn / monthly_budget_limit`: `< 50%` (Xanh), `50-70%` (Vàng), `> 70%` (Đỏ).
8. **Idempotency cho Cron nhắc hạn:**
   - Cron gọi `POST /api/cron/reminders` kèm header `Authorization: Bearer ${CRON_SECRET}`.
   - Gửi thông báo khi `days_left` khớp `remind_before_days`, hoặc `1`, hoặc `0`.
   - Ghi bảng `notification_logs` có ràng buộc `UNIQUE(item_id, due_date_snapshot, channel, days_before)` để không bao giờ gửi trùng trong cùng 1 kỳ.

## 4. Database Schema (`supabase/migrations/001_init_schema.sql`)
- Bảng `profiles`: `id (UUID PK ref auth.users)`, `full_name`, `monthly_budget_limit NUMERIC(14,2) DEFAULT 5000000`, `default_currency DEFAULT 'VND'`, `timezone DEFAULT 'Asia/Ho_Chi_Minh'`, `bank_bin`, `bank_account_no`, `bank_account_name`, `email_notifications BOOLEAN DEFAULT true`, `push_notifications BOOLEAN DEFAULT true`, `created_at`.
- Bảng `recurring_items`: `id UUID PK`, `user_id UUID`, `name TEXT`, `category TEXT`, `item_type ENUM('fixed_bill','subscription','trial')`, `amount NUMERIC(14,2)`, `currency DEFAULT 'VND'`, `is_variable_amount BOOLEAN DEFAULT false`, `split_count INT DEFAULT 1 CHECK (split_count >= 1)`, `billing_cycle ENUM('weekly','monthly','quarterly','yearly','custom_days')`, `custom_interval_days INT`, `anchor_day INT (1..31)`, `next_due_date DATE`, `remind_before_days INT DEFAULT 3`, `payment_source TEXT` (vd: MoMo, Visa MB, Tiền mặt), `auto_renew BOOLEAN DEFAULT true`, `cancel_url TEXT`, `status ENUM('active','paused','cancelled') DEFAULT 'active'`, `notes TEXT`, `created_at`, `updated_at`.
- Bảng `payment_logs`: `id UUID PK`, `item_id UUID`, `user_id UUID`, `paid_amount NUMERIC(14,2)`, `my_share_amount NUMERIC(14,2)`, `currency`, `due_date_snapshot DATE`, `paid_at TIMESTAMPTZ`, `note TEXT`.
- Bảng `push_subscriptions`: `id UUID PK`, `user_id UUID`, `endpoint TEXT UNIQUE`, `p256dh TEXT`, `auth TEXT`, `user_agent TEXT`, `created_at`.
- Bảng `notification_logs`: `id UUID PK`, `item_id UUID`, `user_id UUID`, `due_date_snapshot DATE`, `channel TEXT ('push'|'email')`, `days_before INT`, `status TEXT`, `sent_at`, `UNIQUE(item_id, due_date_snapshot, channel, days_before)`.
- Bắt buộc bật RLS trên cả 5 bảng (user chỉ truy cập được bản ghi của chính mình).

## 5. Bộ mẫu thêm nhanh (Presets UI)
1. Tiền phòng trọ (`fixed_bill`, Nhà ở, monthly)
2. Điện & Nước (`fixed_bill`, Nhà ở, monthly, `is_variable_amount: true`)
3. Gửi xe / Thuê pin (`fixed_bill`, Đi lại, monthly)
4. Gói 4G / Wifi (`subscription`, Viễn thông, monthly)
5. Gói AI - ChatGPT / Gemini / Cursor (`trial` hoặc `subscription`, Học tập & Công việc, monthly)
6. YouTube / Spotify / Netflix (`subscription`, Giải trí, monthly, gợi ý chia nhóm)
7. iCloud / Google One (`subscription`, Lưu trữ, monthly)

## 6. Giao diện (Mobile-First PWA, Tiếng Việt)
- Bottom Navigation Bar trên mobile (4 tab): **Radar (`/`)**, **Khoản chi (`/items`)**, **Lịch (`/calendar`)**, **Cài đặt (`/settings`)**.
- Trang Radar (`/`):
  - Thanh **An toàn ví** (Survival Meter) + 3 thẻ KPI (Chi cố định tháng của bạn / Sắp trả 7 ngày / Gói Trial đang đếm ngược).
  - Danh sách ưu tiên: Quá hạn -> Trong 7 ngày tới. Mỗi thẻ có nút **"Đã đóng"**, nút **"Thu tiền QR"** (nếu `split_count > 1`), và nút **"Hủy ngay"** (nếu là Trial có `cancel_url`).
  - Nút `+` nổi mở drawer/modal thêm nhanh có thanh chọn Preset phía trên.

## 7. Biến môi trường cần thiết (`.env.local`)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:your-email@example.com
RESEND_API_KEY=
CRON_SECRET=
NEXT_PUBLIC_APP_URL=http://localhost:3000