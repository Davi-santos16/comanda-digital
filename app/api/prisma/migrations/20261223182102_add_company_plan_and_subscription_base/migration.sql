-- CreateEnum
CREATE TYPE "CompanyPlan" AS ENUM ('FREE', 'STARTER', 'PRO', 'ENTERPRISE');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELED');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "max_tables" INTEGER,
ADD COLUMN     "max_users" INTEGER,
ADD COLUMN     "plan" "CompanyPlan" NOT NULL DEFAULT 'FREE',
ADD COLUMN     "plan_expires_at" TIMESTAMP(3),
ADD COLUMN     "subscription_status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL';

-- CreateIndex
CREATE INDEX "companies_plan_subscription_status_idx" ON "companies"("plan", "subscription_status");
