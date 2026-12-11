-- AlterTable: tables (nonce de sessão por atendimento, rotacionado ao encerrar ou transferir comanda)
ALTER TABLE "tables" ADD COLUMN "session_nonce" TEXT;

UPDATE "tables"
SET "session_nonce" = gen_random_uuid()::text
WHERE "session_nonce" IS NULL;

ALTER TABLE "tables" ALTER COLUMN "session_nonce" SET NOT NULL;
