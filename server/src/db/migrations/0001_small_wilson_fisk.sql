ALTER TABLE "borrow_lend" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "goal_contributions" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "repayments" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "savings_goals" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "currency_code" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "borrow_lend" ADD CONSTRAINT "borrow_lend_currency_iso_check" CHECK ("borrow_lend"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_currency_iso_check" CHECK ("budgets"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "goal_contributions" ADD CONSTRAINT "goal_contributions_currency_iso_check" CHECK ("goal_contributions"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "repayments" ADD CONSTRAINT "repayments_currency_iso_check" CHECK ("repayments"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_currency_iso_check" CHECK ("savings_goals"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_currency_iso_check" CHECK ("subscriptions"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_currency_iso_check" CHECK ("transactions"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_currency_iso_check" CHECK ("user_preferences"."currency_code" ~ '^[A-Z]{3}$');