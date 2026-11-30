import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Add Backblaze B2 storage fields to the media table.
 *
 * Fields:
 *   b2_key       – S3 object key in the B2 bucket (indexed)
 *   b2_filename  – original filename
 *   b2_mime_type – MIME type
 *   b2_size      – file size in bytes
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "media"
      ADD COLUMN IF NOT EXISTS "b2_key"       varchar,
      ADD COLUMN IF NOT EXISTS "b2_filename"  varchar,
      ADD COLUMN IF NOT EXISTS "b2_mime_type" varchar,
      ADD COLUMN IF NOT EXISTS "b2_size"      numeric;

    CREATE INDEX IF NOT EXISTS "media_b2_key_idx" ON "media" ("b2_key");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "media_b2_key_idx";

    ALTER TABLE "media"
      DROP COLUMN IF EXISTS "b2_key",
      DROP COLUMN IF EXISTS "b2_filename",
      DROP COLUMN IF EXISTS "b2_mime_type",
      DROP COLUMN IF EXISTS "b2_size";
  `)
}
