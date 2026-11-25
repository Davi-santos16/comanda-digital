-- Garante no PostgreSQL que cada mesa tenha no máximo uma comanda ativa (OPEN ou CLOSING)
CREATE UNIQUE INDEX "tabs_active_table_unique_idx"
ON "tabs"("table_id")
WHERE "table_id" IS NOT NULL AND "status" IN ('OPEN', 'CLOSING');
