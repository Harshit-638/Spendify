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
  currencyCode: currencyCodeSchema.optional(),
  monthlyBudgetLimitMinor: z.number().int().min(0).max(1_000_000_000).optional(),
  dailyLimitMinor: z.number().int().min(0).max(100_000_000).optional(),
  universityName: z.string().trim().max(120).nullable().optional(),
  notifyBudgetAlerts: z.boolean().optional(),
  notifyDebtReminders: z.boolean().optional(),
  notifyGoalMilestones: z.boolean().optional(),
});
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>;

export const notificationListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(15),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});
