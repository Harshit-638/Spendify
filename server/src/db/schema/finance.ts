import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  varchar,
  bigint,
  smallint,
  boolean,
  date,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { user } from "./auth.js";

export const userPreferences = pgTable(
  "user_preferences",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    monthlyBudgetLimitMinor: bigint("monthly_budget_limit_minor", {
      mode: "number",
    })
      .notNull()
      .default(0),
    dailyLimitMinor: bigint("daily_limit_minor", { mode: "number" })
      .notNull()
      .default(0),
    universityName: text("university_name"),
    notifyBudgetAlerts: boolean("notify_budget_alerts").notNull().default(true),
    notifyDebtReminders: boolean("notify_debt_reminders")
      .notNull()
      .default(true),
    notifyGoalMilestones: boolean("notify_goal_milestones")
      .notNull()
      .default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "user_preferences_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check(
      "user_preferences_monthly_limit_nonneg",
      sql`${table.monthlyBudgetLimitMinor} >= 0`,
    ),
    check(
      "user_preferences_daily_limit_nonneg",
      sql`${table.dailyLimitMinor} >= 0`,
    ),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull(),
    icon: text("icon").notNull().default("tag"),
    color: text("color").notNull().default("#8B5CF6"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("categories_type_check", sql`${table.type} IN ('income', 'expense')`),
    index("categories_user_id_idx").on(table.userId),
    uniqueIndex("categories_owner_type_name_uidx").on(
      sql`COALESCE(${table.userId}, '__system__')`,
      table.type,
      sql`LOWER(${table.name})`,
    ),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    type: text("type").notNull(),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    title: text("title").notNull(),
    note: text("note"),
    paymentMethod: text("payment_method").notNull().default("upi"),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "transactions_type_check",
      sql`${table.type} IN ('income', 'expense')`,
    ),
    check(
      "transactions_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("transactions_amount_pos_check", sql`${table.amountMinor} > 0`),
    check(
      "transactions_payment_method_check",
      sql`${table.paymentMethod} IN ('upi', 'card', 'cash', 'bank_transfer', 'other')`,
    ),
    index("transactions_user_occurred_idx").on(table.userId, table.occurredOn),
    index("transactions_user_category_occurred_idx").on(
      table.userId,
      table.categoryId,
      table.occurredOn,
    ),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "cascade",
    }),
    month: date("month", { mode: "string" }).notNull(),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    limitMinor: bigint("limit_minor", { mode: "number" }).notNull(),
    alertThresholdPct: smallint("alert_threshold_pct").notNull().default(80),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "budgets_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("budgets_limit_pos_check", sql`${table.limitMinor} > 0`),
    check(
      "budgets_threshold_range_check",
      sql`${table.alertThresholdPct} BETWEEN 10 AND 100`,
    ),
    uniqueIndex("budgets_user_month_category_uidx").on(
      table.userId,
      table.month,
      sql`COALESCE(${table.categoryId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
    ),
  ],
);

export const savingsGoals = pgTable(
  "savings_goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    targetMinor: bigint("target_minor", { mode: "number" }).notNull(),
    currentMinor: bigint("current_minor", { mode: "number" })
      .notNull()
      .default(0),
    targetDate: date("target_date", { mode: "string" }),
    icon: text("icon").notNull().default("sparkles"),
    accentColor: text("accent_color").notNull().default("#8B5CF6"),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "savings_goals_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("savings_goals_target_pos_check", sql`${table.targetMinor} > 0`),
    check("savings_goals_current_nonneg_check", sql`${table.currentMinor} >= 0`),
    check(
      "savings_goals_status_check",
      sql`${table.status} IN ('active', 'completed', 'archived')`,
    ),
    index("savings_goals_user_status_idx").on(table.userId, table.status),
  ],
);

export const goalContributions = pgTable(
  "goal_contributions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => savingsGoals.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    note: text("note"),
    contributedOn: date("contributed_on", { mode: "string" })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "goal_contributions_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("goal_contributions_nonzero_check", sql`${table.amountMinor} <> 0`),
    index("goal_contributions_goal_idx").on(table.goalId, table.contributedOn),
    index("goal_contributions_user_idx").on(table.userId),
  ],
);

export const borrowLend = pgTable(
  "borrow_lend",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    direction: text("direction").notNull(),
    personName: text("person_name").notNull(),
    personContact: text("person_contact"),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    principalMinor: bigint("principal_minor", { mode: "number" }).notNull(),
    remainingMinor: bigint("remaining_minor", { mode: "number" }).notNull(),
    reason: text("reason"),
    issuedOn: date("issued_on", { mode: "string" }).notNull().defaultNow(),
    dueOn: date("due_on", { mode: "string" }),
    status: text("status").notNull().default("open"),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "borrow_lend_direction_check",
      sql`${table.direction} IN ('lent', 'borrowed')`,
    ),
    check(
      "borrow_lend_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("borrow_lend_principal_pos_check", sql`${table.principalMinor} > 0`),
    check(
      "borrow_lend_remaining_bounds_check",
      sql`${table.remainingMinor} >= 0 AND ${table.remainingMinor} <= ${table.principalMinor}`,
    ),
    check(
      "borrow_lend_status_check",
      sql`${table.status} IN ('open', 'partial', 'settled')`,
    ),
    index("borrow_lend_user_status_due_idx").on(
      table.userId,
      table.status,
      table.dueOn,
    ),
  ],
);

export const repayments = pgTable(
  "repayments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    borrowLendId: uuid("borrow_lend_id")
      .notNull()
      .references(() => borrowLend.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    note: text("note"),
    paidOn: date("paid_on", { mode: "string" }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "repayments_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("repayments_amount_pos_check", sql`${table.amountMinor} > 0`),
    index("repayments_record_paid_idx").on(table.borrowLendId, table.paidOn),
    index("repayments_user_idx").on(table.userId),
  ],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("INR"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    frequency: text("frequency").notNull().default("monthly"),
    nextBillingOn: date("next_billing_on", { mode: "string" }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    reminderDaysBefore: smallint("reminder_days_before").notNull().default(3),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "subscriptions_currency_iso_check",
      sql`${table.currencyCode} ~ '^[A-Z]{3}$'`,
    ),
    check("subscriptions_amount_pos_check", sql`${table.amountMinor} > 0`),
    check(
      "subscriptions_frequency_check",
      sql`${table.frequency} IN ('weekly', 'monthly', 'yearly')`,
    ),
    check(
      "subscriptions_reminder_days_check",
      sql`${table.reminderDaysBefore} BETWEEN 0 AND 30`,
    ),
    index("subscriptions_user_active_billing_idx").on(
      table.userId,
      table.isActive,
      table.nextBillingOn,
    ),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    dedupeKey: text("dedupe_key"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "notifications_type_check",
      sql`${table.type} IN ('budget_warning', 'budget_exceeded', 'debt_due_soon', 'debt_overdue', 'goal_milestone', 'subscription_due', 'system')`,
    ),
    index("notifications_user_read_created_idx").on(
      table.userId,
      table.isRead,
      table.createdAt,
    ),
    uniqueIndex("notifications_user_dedupe_uidx")
      .on(table.userId, table.dedupeKey)
      .where(sql`${table.dedupeKey} IS NOT NULL`),
  ],
);
