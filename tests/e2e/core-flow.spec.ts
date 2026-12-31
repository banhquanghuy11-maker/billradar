import { expect, test } from "@playwright/test";

function getDateAfterDaysInHoChiMinh(daysAhead: number): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);

  const utcDate = new Date(Date.UTC(year, month - 1, day + daysAhead));
  const y = String(utcDate.getUTCFullYear()).padStart(4, "0");
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

test.describe("TingVí Core Flow E2E", () => {
  test("chưa đăng nhập truy cập / sẽ chuyển hướng sang /login và /api/health hoạt động", async ({
    page,
    request,
  }) => {
    const healthRes = await request.get("/api/health");
    expect([200, 503]).toContain(healthRes.status());
    const healthJson = await healthRes.json();
    expect(healthJson.app).toBe("ok");

    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "TingVí" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Đăng nhập nhanh với Google/i })
    ).toBeVisible();
  });

  test("thêm gói Trial còn 2 ngày -> hiện ở nhóm Khẩn cấp trên Radar -> đánh dấu Đã hủy -> biến mất khỏi danh sách Active", async ({
    page,
  }) => {
    const email = process.env.E2E_TEST_EMAIL;
    const password = process.env.E2E_TEST_PASSWORD;

    test.skip(
      !email || !password,
      "Cần thiết lập E2E_TEST_EMAIL và E2E_TEST_PASSWORD để chạy luồng E2E có xác thực Supabase."
    );

    const uniqueTrialName = `Cursor Pro Trial E2E ${Date.now()}`;
    const dueInTwoDays = getDateAfterDaysInHoChiMinh(2);

    // 1. Đăng nhập trên /login
    await page.goto("/login");
    await page.locator("#login-email").fill(email!);
    await page.locator("#login-password").fill(password!);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Đóng Onboarding Wizard nếu lần đầu mở trình duyệt sạch
    const skipOnboarding = page.getByRole("button", { name: "Bỏ qua" });
    if (await skipOnboarding.isVisible({ timeout: 3000 }).catch(() => false)) {
      await skipOnboarding.click();
    }

    await expect(page.getByRole("heading", { name: "Radar" })).toBeVisible();

    // 2. Mở modal thêm nhanh 5 giây và tạo gói Trial còn 2 ngày
    await page
      .getByRole("button", { name: /Thêm nhanh|Thêm/i })
      .first()
      .click();

    await expect(
      page.getByRole("heading", { name: /Thêm khoản chi/i })
    ).toBeVisible();

    await page.locator("#item-name").fill(uniqueTrialName);
    await page.locator("#item-amount").fill("500000");
    await page.getByRole("button", { name: "Dùng thử", exact: true }).click();
    await page.locator("#item-due-date").fill(dueInTwoDays);

    // Mở mục Tùy chọn nâng cao để nhập nguồn tiền & link hủy
    await page.getByRole("button", { name: /Tùy chọn nâng cao/i }).click();
    await page.locator("#item-category").fill("Học tập & Công việc");
    await page.locator("#item-payment-source").fill("Visa MB");
    await page.locator("#item-cancel-url").fill("https://cursor.com/settings");

    await page.getByRole("button", { name: "Thêm khoản chi" }).click();

    // 3. Xác nhận gói Trial xuất hiện ở nhóm Khẩn cấp (0..2 ngày) trên Radar
    const urgentGroup = page.getByTestId("radar-urgent-group");
    await expect(urgentGroup).toBeVisible();

    const trialCard = urgentGroup
      .locator('[data-slot="card"]')
      .filter({ hasText: uniqueTrialName });

    await expect(trialCard).toBeVisible();
    await expect(trialCard.getByText("Trial", { exact: true })).toBeVisible();
    await expect(trialCard.getByText("Còn 2 ngày")).toBeVisible();
    await expect(
      trialCard.getByRole("link", { name: /Hủy gói/i })
    ).toBeVisible();

    // 4. Mở menu `...` của thẻ Trial và chọn Đánh dấu đã hủy
    await trialCard
      .getByRole("button", { name: "Tùy chọn khoản chi" })
      .click();
    await page.getByRole("menuitem", { name: "Đánh dấu đã hủy" }).click();

    // 5. Xác nhận gói Trial biến mất khỏi Radar
    await expect(page.getByText(uniqueTrialName)).toHaveCount(0);

    // 6. Kiểm tra trên trang /items (bộ lọc mặc định "Hoạt động") cũng không còn xuất hiện
    await page.goto("/items");
    await expect(page.getByRole("heading", { name: "Khoản chi" })).toBeVisible();
    await expect(page.getByText(uniqueTrialName)).toHaveCount(0);

    // 7. Chuyển bộ lọc sang "Tất cả" để xác nhận trạng thái Đã hủy và dọn dẹp dữ liệu test
    await page.getByRole("button", { name: "Tất cả" }).last().click();
    const cancelledCard = page
      .locator('[data-slot="card"]')
      .filter({ hasText: uniqueTrialName });
    await expect(cancelledCard).toBeVisible();
    await expect(cancelledCard.getByText("Đã hủy")).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await cancelledCard
      .getByRole("button", { name: "Tùy chọn khoản chi" })
      .click();
    await page.getByRole("menuitem", { name: "Xóa khoản chi" }).click();
    await expect(page.getByText(uniqueTrialName)).toHaveCount(0);
  });
});
