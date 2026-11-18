-- Ensure a default company exists for legacy records created before multi-tenancy
INSERT INTO "companies" ("id", "name", "slug", "active", "created_at", "updated_at")
VALUES ('00000000-0000-0000-0000-000000000001', 'Empresa Padrão', 'padrao', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

-- Assign legacy non-MASTER users without company_id to the default company
UPDATE "users"
SET "company_id" = '00000000-0000-0000-0000-000000000001'
WHERE "company_id" IS NULL AND "role" != 'MASTER';

-- DropIndex
DROP INDEX "categories_name_key";

-- DropIndex
DROP INDEX "tables_number_key";

-- AlterTable (add nullable first, backfill legacy rows, then set NOT NULL)
ALTER TABLE "categories" ADD COLUMN "company_id" TEXT;
UPDATE "categories" SET "company_id" = '00000000-0000-0000-0000-000000000001' WHERE "company_id" IS NULL;
ALTER TABLE "categories" ALTER COLUMN "company_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "products" ADD COLUMN "company_id" TEXT;
UPDATE "products" SET "company_id" = '00000000-0000-0000-0000-000000000001' WHERE "company_id" IS NULL;
ALTER TABLE "products" ALTER COLUMN "company_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "tables" ADD COLUMN "company_id" TEXT;
UPDATE "tables" SET "company_id" = '00000000-0000-0000-0000-000000000001' WHERE "company_id" IS NULL;
ALTER TABLE "tables" ALTER COLUMN "company_id" SET NOT NULL;

-- CreateIndex
CREATE INDEX "categories_company_id_idx" ON "categories"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_company_id_name_key" ON "categories"("company_id", "name");

-- CreateIndex
CREATE INDEX "products_company_id_idx" ON "products"("company_id");

-- CreateIndex
CREATE INDEX "tables_company_id_idx" ON "tables"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "tables_company_id_number_key" ON "tables"("company_id", "number");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tables" ADD CONSTRAINT "tables_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
