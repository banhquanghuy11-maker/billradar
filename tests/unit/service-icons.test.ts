import { describe, expect, it } from "vitest";
import { resolveServiceVisual } from "@/src/lib/service-icons";

describe("service-icons: nhận diện icon và bảng màu theo dịch vụ/danh mục", () => {
  it("nhận diện chính xác các dịch vụ sinh viên phổ biến", () => {
    expect(resolveServiceVisual({ name: "Tiền phòng trọ", category: "Nhà ở" }).key).toBe("rent");
    expect(resolveServiceVisual({ name: "Tiền Điện & Nước", category: "Nhà ở" }).key).toBe("utilities");
    expect(resolveServiceVisual({ name: "Gói 4G Viettel", category: "Viễn thông" }).key).toBe("telecom");
    expect(resolveServiceVisual({ name: "Gửi xe tháng", category: "Đi lại" }).key).toBe("parking");
    expect(resolveServiceVisual({ name: "Thuê pin VinFast", category: "Đi lại" }).key).toBe("parking");
    expect(resolveServiceVisual({ name: "Netflix 4K", category: "Giải trí" }).key).toBe("video");
    expect(resolveServiceVisual({ name: "YouTube Premium", category: "Giải trí" }).key).toBe("video");
    expect(resolveServiceVisual({ name: "Spotify Family", category: "Giải trí" }).key).toBe("spotify");
    expect(resolveServiceVisual({ name: "ChatGPT Plus", category: "Học tập" }).key).toBe("ai");
    expect(resolveServiceVisual({ name: "Gemini Advanced", category: "Học tập" }).key).toBe("ai");
    expect(resolveServiceVisual({ name: "iCloud+ 200GB", category: "Lưu trữ" }).key).toBe("cloud");
    expect(resolveServiceVisual({ name: "Dịch vụ lạ", category: "Khác", item_type: "trial" }).key).toBe("trial");
  });
});
