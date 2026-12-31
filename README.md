# BillRadar — Radar Tiền Định Kỳ & Gia Hạn

Ứng dụng web **Mobile-First (PWA)** giúp sinh viên và người trẻ tại Việt Nam quản lý các khoản chi cố định (tiền phòng trọ, điện nước, gửi xe, 4G/Wifi), chia tiền nhóm kèm mã **VietQR** miễn phí, và chặn trừ tiền oan từ các gói dùng thử (**Free Trial**).

## Tính năng nổi bật
- **Radar & Thanh An toàn ví (Survival Meter):** Tự động đổi màu Xanh (`< 50%`), Vàng (`50–70%`), Đỏ (`> 70%`) dựa trên phần chi thực tế của cá nhân (`my_share`), loại trừ Free Trial.
- **Tịnh tiến ngày đến hạn chuẩn xác (`Asia/Ho_Chi_Minh`):** Bảo toàn `anchor_day` (vd: `31/01 → 28/02 → 31/03`, xử lý chuẩn năm nhuận) cho 5 chu kỳ (`weekly`, `monthly`, `quarterly`, `yearly`, `custom_days`).
- **Chia tiền & Thu tiền VietQR:** Tự tính phần cá nhân và số tiền cần thu lại; tạo ảnh QR trực tiếp qua `img.vietqr.io` kèm nút copy mẫu tin nhắn nhắc đóng tiền dán vào Zalo.
- **Lịch tháng & Biểu đồ Donut:** Đánh dấu chấm màu các ngày đến hạn và phân tích cơ cấu chi phí theo danh mục bằng Recharts.
- **Nhắc hạn tự động (Web Push + Email):** Gửi thông báo chống trùng lặp (idempotent) trước hạn đóng tiền và gói Trial sắp gia hạn, hỗ trợ cài PWA trên iOS/Android.
- **Xuất dữ liệu cá nhân:** Tải file CSV (UTF-8 BOM mở chuẩn trên Excel) hoặc JSON.

---

## 1. Hướng dẫn chạy Local

### Yêu cầu
- Node.js `>= 22` và `npm`
- Một project [Supabase](https://supabase.com/) miễn phí

### Các bước thiết lập
1. **Cài đặt dependencies:**
   ```bash
   npm install
   ```

2. **Tạo file môi trường `.env.local`:**
   ```bash
   cp .env.example .env.local
   ```
   Điền các thông số từ Supabase (`Project Settings → API`), Gmail SMTP (`GMAIL_USER`, `GMAIL_APP_PASSWORD`) và khóa VAPID. Để tạo cặp khóa VAPID miễn phí:
   ```bash
   npx web-push generate-vapid-keys
   ```

3. **Khởi tạo cơ sở dữ liệu Supabase:**
   - Mở **Supabase Dashboard → SQL Editor → New query**.
   - Dán toàn bộ nội dung file `supabase/migrations/001_init_schema.sql` và bấm **Run**.
   - *(Nếu dùng Google OAuth)* Vào **Authentication → URL Configuration**, thêm `http://localhost:3000/auth/callback` vào **Redirect URLs** và bật Google provider.

4. **Chạy ứng dụng ở chế độ phát triển:**
   ```bash
   npm run dev
   ```
   Truy cập `http://localhost:3000` và kiểm tra kết nối DB tại `http://localhost:3000/api/health`.

### Chạy kiểm thử
```bash
# Lint & kiểm tra kiểu TypeScript
npm run lint
npx tsc --noEmit

# Unit tests (Vitest)
npx vitest run

# E2E tests (Playwright — cài trình duyệt lần đầu bằng: npx playwright install chromium)
npx playwright test
```
*(Để chạy kịch bản E2E đăng nhập đầy đủ trong `tests/e2e/core-flow.spec.ts`, cần điền thêm `E2E_TEST_EMAIL` và `E2E_TEST_PASSWORD` của một tài khoản test trong `.env.local`.)*

---

## 2. Hướng dẫn chạy bằng Docker & Caddy (Tự động HTTPS)

Dự án sử dụng `Dockerfile` multi-stage (`node:22-alpine`, user non-root `nextjs`, `HEALTHCHECK` kiểm tra `/api/health`) kết hợp **Caddy** tự động cấp chứng chỉ SSL Let's Encrypt.

1. Đảm bảo đã có file `.env.local` đầy đủ biến môi trường.
2. Nếu triển khai lên VPS có tên miền thật, đặt trong `.env.local`:
   ```env
   APP_DOMAIN=billradar.yourdomain.com
   NEXT_PUBLIC_APP_URL=https://billradar.yourdomain.com
   ```
   *(Để chạy thử HTTP cục bộ, giữ nguyên `APP_DOMAIN=:80`.)*
3. Build và khởi chạy toàn bộ stack:
   ```bash
   docker compose --env-file .env.local up -d --build
   ```
4. Kiểm tra trạng thái container:
   ```bash
   docker compose ps
   docker compose logs -f app
   ```

---

## 3. Danh sách Secrets cần điền khi triển khai

### Trên Vercel (Project Settings → Environment Variables)
| Biến môi trường | Bắt buộc | Mô tả |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Có | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có | Public Anon Key của Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Có | Service Role Key (dùng cho Cron & Healthcheck, tuyệt đối không expose ra client) |
| `NEXT_PUBLIC_APP_URL` | Có | URL production (vd: `https://billradar.vercel.app`) |
| `CRON_SECRET` | Có | Chuỗi bí mật dùng để xác thực `POST /api/cron/reminders` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Tùy chọn | Khóa công khai Web Push VAPID |
| `VAPID_PRIVATE_KEY` | Tùy chọn | Khóa bí mật Web Push VAPID |
| `VAPID_SUBJECT` | Tùy chọn | Email hoặc URL liên hệ VAPID (vd: `mailto:you@example.com`) |
| `GMAIL_USER` | Tùy chọn | Địa chỉ Gmail dùng để gửi email nhắc hạn qua Gmail SMTP |
| `GMAIL_APP_PASSWORD` | Tùy chọn | Mật khẩu ứng dụng 16 ký tự của Gmail (App Password) |
| `ADMIN_EMAIL` | Tùy chọn | Email quản trị viên cho trang `/admin` (nhiều email cách nhau bằng dấu phẩy) |

> Nhớ thêm `${NEXT_PUBLIC_APP_URL}/auth/callback` vào **Supabase → Authentication → Redirect URLs** sau khi deploy.

### Trên GitHub Actions (Repository Settings → Secrets and variables → Actions)
| Secret | Dùng cho Workflow | Mô tả |
|---|---|---|
| `APP_URL` | `ci-cd.yml` & `cron-reminder.yml` | URL production của ứng dụng (vd: `https://billradar.yourdomain.com`) |
| `CRON_SECRET` | `cron-reminder.yml` | Trùng khớp 100% với `CRON_SECRET` trên server để chạy nhắc hạn lúc 08:00 sáng VN (`0 1 * * *` UTC) |
| `NEXT_PUBLIC_SUPABASE_URL` | `ci-cd.yml` | Truyền làm build-arg khi build Docker image đẩy lên GHCR |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `ci-cd.yml` | Truyền làm build-arg khi build Docker image đẩy lên GHCR |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | `ci-cd.yml` | Truyền làm build-arg cho Web Push client (nếu bật Web Push) |

*(Biến `GITHUB_TOKEN` đã được GitHub Actions cấp tự động với quyền `packages: write` để đẩy Docker image lên `ghcr.io/<owner>/<repo>` khi push/merge vào nhánh `main`.)*
