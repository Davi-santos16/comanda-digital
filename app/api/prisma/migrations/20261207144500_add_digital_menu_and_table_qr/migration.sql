-- AlterTable: companies (identidade e configurações do cardápio digital)
ALTER TABLE "companies"
    ADD COLUMN "logo_url" TEXT,
    ADD COLUMN "logo_key" TEXT,
    ADD COLUMN "banner_url" TEXT,
    ADD COLUMN "banner_key" TEXT,
    ADD COLUMN "menu_enabled" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "menu_show_table_tab" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "menu_description" TEXT,
    ADD COLUMN "menu_primary_color" TEXT,
    ADD COLUMN "whatsapp" TEXT,
    ADD COLUMN "address" TEXT,
    ADD COLUMN "opening_hours" TEXT,
    ADD COLUMN "latitude" DOUBLE PRECISION,
    ADD COLUMN "longitude" DOUBLE PRECISION,
    ADD COLUMN "geofence_radius_meters" INTEGER;

-- AlterTable: categories (controle de exibição no cardápio digital)
ALTER TABLE "categories"
    ADD COLUMN "show_in_menu" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: products (foto, destaque, ordenação e exibição no cardápio digital)
ALTER TABLE "products"
    ADD COLUMN "image_url" TEXT,
    ADD COLUMN "image_key" TEXT,
    ADD COLUMN "show_in_menu" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: tables (token fixo e único para QR Code da mesa com backfill seguro)
ALTER TABLE "tables" ADD COLUMN "qr_token" TEXT;

UPDATE "tables"
SET "qr_token" = gen_random_uuid()::text
WHERE "qr_token" IS NULL;

ALTER TABLE "tables" ALTER COLUMN "qr_token" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "tables_qr_token_key" ON "tables"("qr_token");
