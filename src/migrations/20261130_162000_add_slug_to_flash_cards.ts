import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "flash_cards" ADD COLUMN IF NOT EXISTS "generate_slug" boolean DEFAULT true;
  ALTER TABLE "flash_cards" ADD COLUMN IF NOT EXISTS "slug" varchar;

  UPDATE "flash_cards"
  SET "slug" = trim(both '-' from lower(regexp_replace(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g'), '-+', '-', 'g')))
  WHERE "slug" IS NULL;

  UPDATE "flash_cards"
  SET "slug" = 'flash-card-' || id
  WHERE "slug" IS NULL OR "slug" = '';

  WITH dupes AS (
    SELECT id, slug, ROW_NUMBER() OVER (PARTITION BY slug ORDER BY id) AS rn
    FROM "flash_cards"
  )
  UPDATE "flash_cards" f
  SET "slug" = f."slug" || '-' || f.id
  FROM dupes d
  WHERE f.id = d.id AND d.rn > 1;

  UPDATE "flash_cards"
  SET "generate_slug" = false
  WHERE "slug" IS NOT NULL;

  ALTER TABLE "flash_cards" ALTER COLUMN "slug" SET NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS "flash_cards_slug_idx" ON "flash_cards" USING btree ("slug");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS "flash_cards_slug_idx";
  ALTER TABLE "flash_cards" DROP COLUMN IF EXISTS "generate_slug";
  ALTER TABLE "flash_cards" DROP COLUMN IF EXISTS "slug";`)
}
