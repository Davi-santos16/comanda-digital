-- AlterEnum
ALTER TYPE "TabType" ADD VALUE 'TAKEOUT';

-- AlterTable
ALTER TABLE "tabs" ADD COLUMN "customer_phone" TEXT;
