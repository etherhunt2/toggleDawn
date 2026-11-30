import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Add canonical `src` URL, `storage_provider` enum, and `b2_folder` enum columns
 * to the `media` table so every uploaded media/file stores its Backblaze S3 source path.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "public"."enum_media_storage_provider" AS ENUM('backblaze', 'local');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "public"."enum_media_b2_folder" AS ENUM('uploads', 'extra');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    ALTER TABLE "media"
      ADD COLUMN IF NOT EXISTS "src"              varchar,
      ADD COLUMN IF NOT EXISTS "storage_provider" "public"."enum_media_storage_provider" DEFAULT 'backblaze',
      ADD COLUMN IF NOT EXISTS "b2_folder"        "public"."enum_media_b2_folder"        DEFAULT 'uploads';

    CREATE INDEX IF NOT EXISTS "media_src_idx" ON "media" ("src");

    UPDATE "media"
      SET "storage_provider" = 'local',
          "src" = CASE
            WHEN "src" IS NULL AND "url" IS NOT NULL THEN "url"
            ELSE "src"
          END
    WHERE "b2_key" IS NULL AND "storage_provider" IS DISTINCT FROM 'local';
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "media_src_idx";

    ALTER TABLE "media"
      DROP COLUMN IF EXISTS "src",
      DROP COLUMN IF EXISTS "storage_provider",
      DROP COLUMN IF EXISTS "b2_folder";

    DROP TYPE IF EXISTS "public"."enum_media_storage_provider";
    DROP TYPE IF EXISTS "public"."enum_media_b2_folder";
  `)
}
