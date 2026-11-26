-- DropIndex
DROP INDEX IF EXISTS "tabs_company_id_status_idx";

-- CreateIndex
CREATE INDEX "tabs_company_id_status_closed_at_idx" ON "tabs"("company_id", "status", "closed_at");
