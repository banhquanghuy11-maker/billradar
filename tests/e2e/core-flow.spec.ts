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

  test("thêm gói Dùng thử còn 2 ngày -> hiện trên tab Hóa đơn -> đánh dấu Đã hủy -> biến mất khỏi danh sách Active", async ({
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

    // Đóng Onboarding 3 chạm nếu lần đầu mở trình duyệt sạch
    const skipOnboarding = page.getByRole("button", { name: "Bỏ qua" });
    if (await skipOnboarding.isVisible({ timeout: 3000 }).catch(() => false)) {
      await skipOnboarding.click();
    }

    // 2. Chuyển sang tab "Hóa đơn" trên Trang chủ và bấm "+ Hóa đơn"
    const billsTab = page.getByRole("tab", { name: /Hóa đơn/i });
    await expect(billsTab).toBeVisible();
    await billsTab.click();

    await page.getByRole("button", { name: "Hóa đơn" }).click();

    await expect(
      page.getByRole("heading", { name: "Thêm hóa đơn định kỳ" })
    ).toBeVisible();

    await page.locator("#item-name").fill(uniqueTrialName);
    await page.locator("#item-amount").fill("500000");
    await page.locator("#item-due-date").fill(dueInTwoDays);

    // Mở mục Tùy chọn thêm để chọn loại Dùng thử & nhập link hủy
    await page.getByRole("button", { name: /Tùy chọn thêm/i }).click();
    await page.getByRole("button", { name: "Dùng thử", exact: true }).click();
    await page.locator("#item-category").fill("Học tập & Công việc");
    await page.locator("#item-cancel-url").fill("https://cursor.com/settings");

    await page.getByRole("button", { name: "Lưu hóa đơn" }).click();

    // 3. Xác nhận gói Dùng thử xuất hiện trong danh sách Hóa đơn sắp tới
    const trialCard = page
      .locator('[data-slot="card"]')
      .filter({ hasText: uniqueTrialName });

    await expect(trialCard).toBeVisible();
    await expect(trialCard.getByText("Dùng thử")).toBeVisible();
    await expect(trialCard.getByText("Còn 2 ngày")).toBeVisible();
    await expect(
      trialCard.getByRole("link", { name: /Hủy/i })
    ).toBeVisible();

    // 4. Chạm thẻ mở chi tiết và chọn Đánh dấu đã hủy
    await trialCard.getByText(uniqueTrialName).click();
    await page.getByRole("button", { name: "Đánh dấu đã hủy" }).click();

    // 5. Xác nhận gói Dùng thử biến mất khỏi danh sách Active
    await expect(page.getByText(uniqueTrialName)).toHaveCount(0);

    // 6. Dọn dẹp bản ghi đã hủy qua API
    const cancelledRes = await page.request.get("/api/items?status=cancelled");
    if (cancelledRes.ok()) {
      const json = (await cancelledRes.json()) as {
        items?: Array<{ id: string; name: string }>;
      };
      const created = (json.items ?? []).find(
        (i) => i.name === uniqueTrialName
      );
      expect(created).toBeDefined();
      if (created) {
        const delRes = await page.request.delete(`/api/items/${created.id}`);
        expect(delRes.ok()).toBe(true);
      }
    }
  });
});
