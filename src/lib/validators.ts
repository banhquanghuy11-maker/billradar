import { z } from "zod";
import {
  COVER_THEME_KEYS,
  isValidAvatarValue,
} from "@/src/lib/avatar-presets";
import { ALLOWED_REMINDER_HOURS, parseISODate } from "@/src/lib/billing-date";

export const itemTypeSchema = z.enum(["fixed_bill", "subscription", "trial"]);

export const billingCycleSchema = z.enum([
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "custom_days",
]);

export const itemStatusSchema = z.enum(["active", "paused", "cancelled"]);

export const userPersonaSchema = z.enum([
  "student",
  "worker",
  "freelancer",
  "family",
]);

export const financialGoalSchema = z.enum([
  "control_spending",
  "save_goal",
  "group_bills",
  "simple_track",
]);

export const budgetModeSchema = z.enum(["wallet_dynamic", "fixed_cap"]);

export const cycleTypeSchema = z.enum(["weekly", "monthly"]);

export const uuidSchema = z.string().uuid("ID không đúng định dạng UUID");

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày đến hạn phải có định dạng YYYY-MM-DD")
  .refine(
    (val) => {
      try {
        parseISODate(val);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Ngày đến hạn không tồn tại trong lịch" }
  );

/**
 * Chuyển chuỗi rỗng "" hoặc chỉ gồm khoảng trắng "   " thành null trước khi validate.
 * Giữ nguyên undefined nếu caller không truyền trường (hữu ích cho PATCH).
 */
function emptyStringToNull(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return val;
}

/**
 * Chuyển chuỗi rỗng "" / khoảng trắng / null thành undefined để kích hoạt default hoặc optional.
 */
function emptyToUndefined(val: unknown): unknown {
  if (val === undefined || val === null) return undefined;
  if (typeof val === "string" && val.trim().length === 0) return undefined;
  return val;
}

const optionalNullableTrimmedString = (maxLength: number) =>
  z.preprocess(
    emptyStringToNull,
    z
      .string()
      .max(maxLength, `Tối đa ${maxLength} ký tự`)
      .nullable()
      .optional()
  );

const optionalCancelUrlSchema = z.preprocess(
  emptyStringToNull,
  z
    .string()
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      },
      {
        message:
          "Link hủy phải là URL hợp lệ bắt đầu bằng http:// hoặc https://",
      }
    )
    .nullable()
    .optional()
);

const optionalCustomIntervalSchema = z.preprocess(
  emptyStringToNull,
  z
    .union([
      z.null(),
      z.coerce
        .number()
        .refine((v) => Number.isFinite(v), "Số ngày chu kỳ tùy chỉnh không hợp lệ")
        .int("Số ngày chu kỳ tùy chỉnh phải là số nguyên")
        .min(1, "Số ngày chu kỳ tùy chỉnh tối thiểu là 1")
        .max(3650, "Số ngày chu kỳ tùy chỉnh tối đa là 3650"),
    ])
    .optional()
);

const optionalAnchorDaySchema = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number()
    .int("Ngày neo phải là số nguyên")
    .min(1, "Ngày neo từ 1 đến 31")
    .max(31, "Ngày neo từ 1 đến 31")
    .optional()
);

const optionalRemindDaysSchema = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number()
    .int("Số ngày nhắc trước phải là số nguyên")
    .min(0, "Số ngày nhắc trước không được âm")
    .max(90, "Số ngày nhắc trước tối đa 90 ngày")
    .default(3)
);

export const createRecurringItemSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập tên khoản chi")
      .max(120, "Tên khoản chi tối đa 120 ký tự"),
    category: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập danh mục")
      .max(60, "Danh mục tối đa 60 ký tự"),
    item_type: itemTypeSchema.default("fixed_bill"),
    amount: z.coerce
      .number()
      .refine((v) => Number.isFinite(v), "Số tiền không hợp lệ")
      .min(0, "Số tiền không được âm")
      .max(1_000_000_000_000, "Số tiền quá lớn"),
    currency: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(3).max(10).default("VND")
    ),
    is_variable_amount: z.boolean().default(false),
    split_count: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int("Số người chia phải là số nguyên")
        .min(1, "Số người chia tối thiểu là 1")
        .max(50, "Số người chia tối đa là 50")
        .default(1)
    ),
    billing_cycle: billingCycleSchema.default("monthly"),
    custom_interval_days: optionalCustomIntervalSchema,
    anchor_day: optionalAnchorDaySchema,
    next_due_date: isoDateSchema,
    remind_before_days: optionalRemindDaysSchema,
    payment_source: optionalNullableTrimmedString(100),
    auto_renew: z.boolean().default(true),
    cancel_url: optionalCancelUrlSchema,
    status: itemStatusSchema.default("active"),
    notes: optionalNullableTrimmedString(500),
    group_id: z.preprocess(emptyStringToNull, uuidSchema.nullable().optional()),
    default_wallet_id: z.preprocess(
      emptyStringToNull,
      uuidSchema.nullable().optional()
    ),
    sinking_saved_amount: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .refine((v) => Number.isFinite(v), "Số tiền đã gom không hợp lệ")
        .min(0, "Số tiền đã gom không được âm")
        .max(1_000_000_000_000, "Số tiền đã gom quá lớn")
        .optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (
      data.billing_cycle === "custom_days" &&
      (data.custom_interval_days === null ||
        data.custom_interval_days === undefined ||
        data.custom_interval_days < 1)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["custom_interval_days"],
        message: "Vui lòng nhập số ngày cho chu kỳ tùy chỉnh (>= 1)",
      });
    }
  });

export const updateRecurringItemSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Tên khoản chi không được để trống")
      .max(120, "Tên khoản chi tối đa 120 ký tự")
      .optional(),
    category: z
      .string()
      .trim()
      .min(1, "Danh mục không được để trống")
      .max(60, "Danh mục tối đa 60 ký tự")
      .optional(),
    item_type: itemTypeSchema.optional(),
    amount: z.coerce
      .number()
      .refine((v) => Number.isFinite(v), "Số tiền không hợp lệ")
      .min(0, "Số tiền không được âm")
      .max(1_000_000_000_000, "Số tiền quá lớn")
      .optional(),
    currency: z.string().trim().min(3).max(10).optional(),
    is_variable_amount: z.boolean().optional(),
    split_count: z.coerce
      .number()
      .int("Số người chia phải là số nguyên")
      .min(1, "Số người chia tối thiểu là 1")
      .max(50, "Số người chia tối đa là 50")
      .optional(),
    billing_cycle: billingCycleSchema.optional(),
    custom_interval_days: optionalCustomIntervalSchema,
    anchor_day: optionalAnchorDaySchema,
    next_due_date: isoDateSchema.optional(),
    remind_before_days: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int("Số ngày nhắc trước phải là số nguyên")
        .min(0, "Số ngày nhắc trước không được âm")
        .max(90, "Số ngày nhắc trước tối đa 90 ngày")
        .optional()
    ),
    payment_source: optionalNullableTrimmedString(100),
    auto_renew: z.boolean().optional(),
    cancel_url: optionalCancelUrlSchema,
    status: itemStatusSchema.optional(),
    notes: optionalNullableTrimmedString(500),
    group_id: z.preprocess(emptyStringToNull, uuidSchema.nullable().optional()),
    default_wallet_id: z.preprocess(
      emptyStringToNull,
      uuidSchema.nullable().optional()
    ),
    sinking_saved_amount: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .refine((v) => Number.isFinite(v), "Số tiền đã gom không hợp lệ")
        .min(0, "Số tiền đã gom không được âm")
        .max(1_000_000_000_000, "Số tiền đã gom quá lớn")
        .optional()
    ),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Không có trường dữ liệu nào cần cập nhật",
  });

export const payRecurringItemSchema = z.object({
  paid_amount: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .refine((v) => Number.isFinite(v), "Số tiền thực tế không hợp lệ")
      .min(0, "Số tiền thực tế không được âm")
      .max(1_000_000_000_000, "Số tiền thực tế quá lớn")
      .optional()
  ),
  note: optionalNullableTrimmedString(300),
  paid_at: z.preprocess(
    emptyToUndefined,
    z.string().datetime({ offset: true }).optional()
  ),
  wallet_id: z.preprocess(emptyStringToNull, uuidSchema.nullable().optional()),
  record_transaction: z.boolean().optional().default(true),
});

export const updateProfileSchema = z
  .object({
    full_name: optionalNullableTrimmedString(100),
    display_name: optionalNullableTrimmedString(60),
    bio: optionalNullableTrimmedString(120),
    avatar_url: z.preprocess(
      emptyStringToNull,
      z
        .string()
        .max(500, "Đường dẫn ảnh đại diện quá dài")
        .refine((val) => isValidAvatarValue(val), {
          message: "Ảnh đại diện không hợp lệ",
        })
        .nullable()
        .optional()
    ),
    cover_theme: z.enum(COVER_THEME_KEYS).optional(),
    share_bank_in_groups: z.boolean().optional(),
    monthly_budget_limit: z.coerce
      .number()
      .refine((v) => Number.isFinite(v), "Hạn mức ví không hợp lệ")
      .min(0, "Hạn mức ví không được âm")
      .max(1_000_000_000_000, "Hạn mức ví quá lớn")
      .optional(),
    default_currency: z.string().trim().min(3).max(10).optional(),
    timezone: z.string().trim().min(1).max(60).optional(),
    bank_bin: optionalNullableTrimmedString(20),
    bank_account_no: optionalNullableTrimmedString(40),
    bank_account_name: optionalNullableTrimmedString(100),
    email_notifications: z.boolean().optional(),
    push_notifications: z.boolean().optional(),
    sound_enabled: z.boolean().optional(),
    user_persona: userPersonaSchema.optional(),
    financial_goal: financialGoalSchema.optional(),
    budget_mode: budgetModeSchema.optional(),
    cycle_type: cycleTypeSchema.optional(),
    cycle_start_day: z.coerce
      .number()
      .int("Ngày bắt đầu chu kỳ phải là số nguyên")
      .min(1, "Ngày bắt đầu chu kỳ từ 1 đến 31")
      .max(31, "Ngày bắt đầu chu kỳ từ 1 đến 31")
      .optional(),
    reminder_hour: z.coerce
      .number()
      .int("Khung giờ nhắc phải là số nguyên")
      .refine(
        (hour) =>
          (ALLOWED_REMINDER_HOURS as readonly number[]).includes(hour),
        {
          message:
            "Khung giờ nhắc phải thuộc danh sách: 07:00, 08:00, 09:00, 12:00, 18:00, 20:00, 21:00",
        }
      )
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Không có thông tin hồ sơ nào cần cập nhật",
  });

export function formatZodError(error: z.ZodError) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }

  return {
    error: error.issues[0]?.message ?? "Dữ liệu đầu vào không hợp lệ",
    fieldErrors,
  };
}

export type CreateRecurringItemInput = z.infer<typeof createRecurringItemSchema>;
export type UpdateRecurringItemInput = z.infer<typeof updateRecurringItemSchema>;
export type PayRecurringItemInput = z.infer<typeof payRecurringItemSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
