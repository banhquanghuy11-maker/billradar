import type { BillingCycle, ItemType } from "@/types/database";

export interface StudentPreset {
  id: string;
  serviceKey: string;
  label: string;
  name: string;
  category: string;
  item_type: ItemType;
  billing_cycle: BillingCycle;
  is_variable_amount: boolean;
  split_count: number;
  suggested_amount: number;
  payment_source: string;
  cancel_url?: string;
  notes?: string;
}

export const STUDENT_PRESETS: StudentPreset[] = [
  {
    id: "rent",
    serviceKey: "rent",
    label: "Tiền phòng",
    name: "Tiền phòng trọ",
    category: "Nhà ở",
    item_type: "fixed_bill",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 1,
    suggested_amount: 3000000,
    payment_source: "Chuyển khoản",
  },
  {
    id: "utilities",
    serviceKey: "utilities",
    label: "Điện & Nước",
    name: "Tiền Điện & Nước",
    category: "Nhà ở",
    item_type: "fixed_bill",
    billing_cycle: "monthly",
    is_variable_amount: true,
    split_count: 2,
    suggested_amount: 600000,
    payment_source: "Chuyển khoản",
    notes: "Số tiền thay đổi theo chỉ số điện nước mỗi tháng",
  },
  {
    id: "telecom",
    serviceKey: "telecom",
    label: "4G / Wifi",
    name: "Gói 4G / Wifi",
    category: "Viễn thông",
    item_type: "subscription",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 1,
    suggested_amount: 120000,
    payment_source: "MoMo",
  },
  {
    id: "parking",
    serviceKey: "parking",
    label: "Gửi xe / Thuê pin",
    name: "Gửi xe / Thuê pin",
    category: "Đi lại",
    item_type: "fixed_bill",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 1,
    suggested_amount: 150000,
    payment_source: "Tiền mặt",
  },
  {
    id: "youtube-netflix",
    serviceKey: "video",
    label: "YouTube / Netflix",
    name: "YouTube Premium / Netflix",
    category: "Giải trí",
    item_type: "subscription",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 4,
    suggested_amount: 260000,
    payment_source: "MoMo",
    notes: "Gói chia nhóm bạn bè",
  },
  {
    id: "spotify",
    serviceKey: "spotify",
    label: "Spotify",
    name: "Spotify Family",
    category: "Giải trí",
    item_type: "subscription",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 4,
    suggested_amount: 100000,
    payment_source: "MoMo",
    notes: "Chia nhóm nghe nhạc",
  },
  {
    id: "ai-tools",
    serviceKey: "ai",
    label: "ChatGPT / Gemini",
    name: "ChatGPT / Gemini / Cursor",
    category: "Học tập & Công việc",
    item_type: "trial",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 1,
    suggested_amount: 500000,
    payment_source: "Visa MB",
    cancel_url: "https://chatgpt.com/#settings/Subscription",
    notes: "Nhớ hủy trước hạn nếu không dùng tiếp sau Free Trial",
  },
  {
    id: "cloud-storage",
    serviceKey: "cloud",
    label: "iCloud / Google One",
    name: "iCloud / Google One",
    category: "Lưu trữ",
    item_type: "subscription",
    billing_cycle: "monthly",
    is_variable_amount: false,
    split_count: 1,
    suggested_amount: 45000,
    payment_source: "MoMo",
  },
];

export const PAYMENT_SOURCE_SUGGESTIONS = [
  "MoMo",
  "Chuyển khoản",
  "Visa MB",
  "ZaloPay",
  "Tiền mặt",
  "ShopeePay",
];

export const CATEGORY_SUGGESTIONS = [
  "Nhà ở",
  "Đi lại",
  "Viễn thông",
  "Học tập & Công việc",
  "Giải trí",
  "Lưu trữ",
  "Sức khỏe",
  "Khác",
];

export interface VietnamBank {
  bin: string;
  shortName: string;
  name: string;
}

export const VIETNAM_BANKS: VietnamBank[] = [
  { bin: "970422", shortName: "MB Bank", name: "Ngân hàng TMCP Quân đội (MB)" },
  { bin: "970436", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại thương Việt Nam" },
  { bin: "970407", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ thương Việt Nam" },
  { bin: "970418", shortName: "BIDV", name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam" },
  { bin: "970415", shortName: "VietinBank", name: "Ngân hàng TMCP Công thương Việt Nam" },
  { bin: "970416", shortName: "ACB", name: "Ngân hàng TMCP Á Châu" },
  { bin: "970432", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng" },
  { bin: "970423", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong" },
  { bin: "970403", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín" },
  { bin: "970405", shortName: "Agribank", name: "Ngân hàng Nông nghiệp và PTNT Việt Nam" },
  { bin: "970441", shortName: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam" },
  { bin: "970437", shortName: "HDBank", name: "Ngân hàng TMCP Phát triển TP.HCM" },
  { bin: "970426", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải" },
  { bin: "970448", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông" },
  { bin: "970443", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội" },
  { bin: "546034", shortName: "CAKE", name: "CAKE by VPBank" },
  { bin: "963388", shortName: "Timo", name: "Timo Digital Bank" },
];

export function getBankShortName(bin: string | null | undefined): string | null {
  if (!bin) return null;
  const found = VIETNAM_BANKS.find((bank) => bank.bin === bin.trim());
  return found ? found.shortName : bin;
}
