import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_auth_provider" AS ENUM('local', 'google');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'redis-sync' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'redis-sync' BEFORE 'schedulePublish';
  ALTER TABLE "users" ADD COLUMN "given_name" varchar;
  ALTER TABLE "users" ADD COLUMN "family_name" varchar;
  ALTER TABLE "users" ADD COLUMN "profile_image_id" integer;
  ALTER TABLE "users" ADD COLUMN "profile_image_url" varchar;
  ALTER TABLE "users" ADD COLUMN "locale" varchar;
  ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "auth_provider" "enum_users_auth_provider" DEFAULT 'local' NOT NULL;
  ALTER TABLE "users" ADD COLUMN "google_id" varchar;
  ALTER TABLE "users" ADD COLUMN "last_login_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "auth_data_provider" varchar;
  ALTER TABLE "users" ADD COLUMN "auth_data_provider_account_id" varchar;
  ALTER TABLE "users" ADD COLUMN "auth_data_token_type" varchar;
  ALTER TABLE "users" ADD COLUMN "auth_data_scope" varchar;
  ALTER TABLE "users" ADD COLUMN "auth_data_access_token" varchar;
  ALTER TABLE "users" ADD COLUMN "auth_data_refresh_token" varchar;
  ALTER TABLE "users" ADD COLUMN "auth_data_expires_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "auth_data_raw_profile" jsonb;
  ALTER TABLE "users" ADD CONSTRAINT "users_profile_image_id_media_id_fk" FOREIGN KEY ("profile_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "users_profile_image_idx" ON "users" USING btree ("profile_image_id");
  CREATE UNIQUE INDEX "users_google_id_idx" ON "users" USING btree ("google_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" DROP CONSTRAINT "users_profile_image_id_media_id_fk";
  
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "users_profile_image_idx";
  DROP INDEX "users_google_id_idx";
  ALTER TABLE "users" DROP COLUMN "given_name";
  ALTER TABLE "users" DROP COLUMN "family_name";
  ALTER TABLE "users" DROP COLUMN "profile_image_id";
  ALTER TABLE "users" DROP COLUMN "profile_image_url";
  ALTER TABLE "users" DROP COLUMN "locale";
  ALTER TABLE "users" DROP COLUMN "email_verified";
  ALTER TABLE "users" DROP COLUMN "auth_provider";
  ALTER TABLE "users" DROP COLUMN "google_id";
  ALTER TABLE "users" DROP COLUMN "last_login_at";
  ALTER TABLE "users" DROP COLUMN "auth_data_provider";
  ALTER TABLE "users" DROP COLUMN "auth_data_provider_account_id";
  ALTER TABLE "users" DROP COLUMN "auth_data_token_type";
  ALTER TABLE "users" DROP COLUMN "auth_data_scope";
  ALTER TABLE "users" DROP COLUMN "auth_data_access_token";
  ALTER TABLE "users" DROP COLUMN "auth_data_refresh_token";
  ALTER TABLE "users" DROP COLUMN "auth_data_expires_at";
  ALTER TABLE "users" DROP COLUMN "auth_data_raw_profile";
  DROP TYPE "public"."enum_users_auth_provider";`)
}
