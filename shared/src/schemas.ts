import { z } from "zod";
import { currencyCodeSchema } from "./currency.js";

export const transactionTypeSchema = z.enum(["income", "expense"]);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

export const paymentMethodSchema = z.enum([
  "upi",
  "card",
  "cash",
  "bank_transfer",
  "other",
]);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const borrowLendDirectionSchema = z.enum(["lent", "borrowed"]);
export type BorrowLendDirection = z.infer<typeof borrowLendDirectionSchema>;

export const borrowLendStatusSchema = z.enum(["open", "partial", "settled"]);
export type BorrowLendStatus = z.infer<typeof borrowLendStatusSchema>;

export const subscriptionFrequencySchema = z.enum([
  "weekly",
  "monthly",
  "yearly",
]);
export type SubscriptionFrequency = z.infer<typeof subscriptionFrequencySchema>;

export const notificationTypeSchema = z.enum([
  "budget_warning",
  "budget_exceeded",
  "debt_due_soon",
  "debt_overdue",
  "goal_milestone",
  "subscription_due",
  "system",
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthStringRegex = /^\d{4}-\d{2}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const updateUserProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80).optional(),
  currencyCode: currencyCodeSchema.optional(),
  monthlyBudgetLimitMinor: z.number().int().min(0).max(1_000_000_000).optional(),
  dailyLimitMinor: z.number().int().min(0).max(100_000_000).optional(),
  universityName: z.string().trim().max(120).nullable().optional(),
  notifyBudgetAlerts: z.boolean().optional(),
  notifyDebtReminders: z.boolean().optional(),
  notifyGoalMilestones: z.boolean().optional(),
});
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>;

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name").max(50),
  type: transactionTypeSchema,
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .default("#8B5CF6"),
  icon: z.string().trim().min(1).max(32).default("tag"),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1, "Enter a category name").max(50).optional(),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
      .optional(),
    icon: z.string().trim().min(1).max(32).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const createTransactionSchema = z.object({
  title: z.string().trim().min(1, "Enter a description").max(120),
  type: transactionTypeSchema,
  currencyCode: currencyCodeSchema,
  amountMinor: z
    .number()
    .int("Amount must be a whole minor-unit integer")
    .positive("Amount must be greater than zero")
    .max(1_000_000_000, "Amount exceeds maximum allowed limit"),
  categoryId: z.string().uuid("Invalid category").nullable().optional(),
  paymentMethod: paymentMethodSchema.default("upi"),
  occurredOn: z
    .string()
    .regex(isoDateRegex, "Date must be in YYYY-MM-DD format"),
  note: z.string().trim().max(500).nullable().optional(),
});
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const updateTransactionSchema = createTransactionSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;

export const transactionListQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    type: transactionTypeSchema.optional(),
    categoryId: z.string().uuid().optional(),
    currencyCode: currencyCodeSchema.optional(),
    from: z.string().regex(isoDateRegex).optional(),
    to: z.string().regex(isoDateRegex).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: "From date must be on or before To date.",
    path: ["from"],
  });
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;

export const notificationListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(15),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createBudgetSchema = z.object({
  categoryId: z.string().uuid("Invalid category").nullable().optional(),
  month: z
    .string()
    .regex(monthStringRegex, "Month must be in YYYY-MM format"),
  currencyCode: currencyCodeSchema,
  limitMinor: z
    .number()
    .int("Budget limit must be a whole minor-unit integer")
    .positive("Budget limit must be greater than zero")
    .max(1_000_000_000, "Budget limit exceeds maximum allowed value"),
  alertThresholdPct: z.number().int().min(10).max(100).default(80),
});
export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;

export const updateBudgetSchema = z
  .object({
    currencyCode: currencyCodeSchema.optional(),
    limitMinor: z
      .number()
      .int("Budget limit must be a whole minor-unit integer")
      .positive("Budget limit must be greater than zero")
      .max(1_000_000_000, "Budget limit exceeds maximum allowed value")
      .optional(),
    alertThresholdPct: z.number().int().min(10).max(100).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;

export const budgetListQuerySchema = z.object({
  month: z.string().regex(monthStringRegex).optional(),
});
export type BudgetListQuery = z.infer<typeof budgetListQuerySchema>;

export const copyBudgetsSchema = z
  .object({
    sourceMonth: z
      .string()
      .regex(monthStringRegex, "Source month must be in YYYY-MM format"),
    targetMonth: z
      .string()
      .regex(monthStringRegex, "Target month must be in YYYY-MM format"),
  })
  .refine((data) => data.sourceMonth !== data.targetMonth, {
    message: "Source and target months must be different.",
    path: ["targetMonth"],
  });
export type CopyBudgetsInput = z.infer<typeof copyBudgetsSchema>;

export const createSavingsGoalSchema = z.object({
  title: z.string().trim().min(1, "Enter a goal title").max(100),
  currencyCode: currencyCodeSchema,
  targetMinor: z
    .number()
    .int("Target amount must be a whole minor-unit integer")
    .positive("Target amount must be greater than zero")
    .max(1_000_000_000, "Target amount exceeds maximum allowed value"),
  currentMinor: z
    .number()
    .int("Initial saved amount must be a whole minor-unit integer")
    .min(0, "Saved amount cannot be negative")
    .max(1_000_000_000)
    .default(0),
  targetDate: z
    .string()
    .regex(isoDateRegex, "Target date must be in YYYY-MM-DD format")
    .nullable()
    .optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Accent color must be a 6-digit hex code")
    .default("#8B5CF6"),
});
export type CreateSavingsGoalInput = z.infer<typeof createSavingsGoalSchema>;

export const userRoleSchema = z.enum(["student", "admin"]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const adminUpdateUserRoleSchema = z.object({
  role: userRoleSchema,
});
export type AdminUpdateUserRoleInput = z.infer<typeof adminUpdateUserRoleSchema>;

export const updateSavingsGoalSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a goal title").max(100).optional(),
    currencyCode: currencyCodeSchema.optional(),
    targetMinor: z
      .number()
      .int("Target amount must be a whole minor-unit integer")
      .positive("Target amount must be greater than zero")
      .max(1_000_000_000, "Target amount exceeds maximum allowed value")
      .optional(),
    targetDate: z
      .string()
      .regex(isoDateRegex, "Target date must be in YYYY-MM-DD format")
      .nullable()
      .optional(),
    accentColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Accent color must be a 6-digit hex code")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });
export type UpdateSavingsGoalInput = z.infer<typeof updateSavingsGoalSchema>;

export const contributeGoalSchema = z.object({
  amountMinor: z
    .number()
    .int("Contribution must be a whole minor-unit integer")
    .positive("Contribution must be greater than zero")
    .max(1_000_000_000, "Contribution exceeds maximum allowed value"),
  note: z.string().trim().max(240).nullable().optional(),
  contributedOn: z
    .string()
    .regex(isoDateRegex, "Date must be in YYYY-MM-DD format")
    .optional(),
});
export type ContributeGoalInput = z.infer<typeof contributeGoalSchema>;

export const createBorrowLendSchema = z.object({
  direction: borrowLendDirectionSchema,
  personName: z.string().trim().min(1, "Enter the person's name").max(80),
  personContact: z.string().trim().max(80).nullable().optional(),
  currencyCode: currencyCodeSchema,
  principalMinor: z
    .number()
    .int("Amount must be a whole minor-unit integer")
    .positive("Amount must be greater than zero")
    .max(1_000_000_000, "Amount exceeds maximum allowed value"),
  reason: z.string().trim().max(240).nullable().optional(),
  issuedOn: z
    .string()
    .regex(isoDateRegex, "Date must be in YYYY-MM-DD format"),
  dueOn: z
    .string()
    .regex(isoDateRegex, "Due date must be in YYYY-MM-DD format")
    .nullable()
    .optional(),
});
export type CreateBorrowLendInput = z.infer<typeof createBorrowLendSchema>;

export const updateBorrowLendSchema = z
  .object({
    personName: z.string().trim().min(1, "Enter the person's name").max(80).optional(),
    personContact: z.string().trim().max(80).nullable().optional(),
    reason: z.string().trim().max(240).nullable().optional(),
    issuedOn: z
      .string()
      .regex(isoDateRegex, "Date must be in YYYY-MM-DD format")
      .optional(),
    dueOn: z
      .string()
      .regex(isoDateRegex, "Due date must be in YYYY-MM-DD format")
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });
export type UpdateBorrowLendInput = z.infer<typeof updateBorrowLendSchema>;

export const repayBorrowLendSchema = z.object({
  amountMinor: z
    .number()
    .int("Repayment must be a whole minor-unit integer")
    .positive("Repayment must be greater than zero")
    .max(1_000_000_000, "Repayment exceeds maximum allowed value"),
  note: z.string().trim().max(240).nullable().optional(),
  paidOn: z
    .string()
    .regex(isoDateRegex, "Date must be in YYYY-MM-DD format")
    .optional(),
});
export type RepayBorrowLendInput = z.infer<typeof repayBorrowLendSchema>;

export const borrowLendListQuerySchema = z.object({
  direction: borrowLendDirectionSchema.optional(),
  status: borrowLendStatusSchema.optional(),
});
export type BorrowLendListQuery = z.infer<typeof borrowLendListQuerySchema>;
