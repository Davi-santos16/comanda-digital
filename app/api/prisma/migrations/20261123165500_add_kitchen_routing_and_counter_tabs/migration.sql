-- CreateEnum
CREATE TYPE "TabType" AS ENUM ('TABLE', 'COUNTER');

-- AlterTable: Category.send_to_kitchen
ALTER TABLE "categories" ADD COLUMN "send_to_kitchen" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: Product.send_to_kitchen (nullable override)
ALTER TABLE "products" ADD COLUMN "send_to_kitchen" BOOLEAN;

-- AlterTable: Tab (add company_id with safe backfill from tables, allow nullable table_id, add type & customer_name)
ALTER TABLE "tabs" ADD COLUMN "company_id" TEXT;
UPDATE "tabs" AS t
SET "company_id" = rt."company_id"
FROM "tables" AS rt
WHERE t."table_id" = rt."id" AND t."company_id" IS NULL;
ALTER TABLE "tabs" ALTER COLUMN "company_id" SET NOT NULL;

ALTER TABLE "tabs" ADD COLUMN "type" "TabType" NOT NULL DEFAULT 'TABLE';
ALTER TABLE "tabs" ADD COLUMN "customer_name" TEXT;
ALTER TABLE "tabs" ALTER COLUMN "table_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "tabs_company_id_status_idx" ON "tabs"("company_id", "status");

-- AddForeignKey
ALTER TABLE "tabs" ADD CONSTRAINT "tabs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
