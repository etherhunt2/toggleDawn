import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "exams" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"short_code" varchar,
  	"default_duration" numeric,
  	"default_full_marks" numeric,
  	"description" varchar,
  	"is_system" boolean DEFAULT false,
  	"owner_id" integer,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "test_scores" ALTER COLUMN "exam_name" DROP NOT NULL;
  ALTER TABLE "test_scores" ALTER COLUMN "subject" DROP NOT NULL;
  ALTER TABLE "users" ALTER COLUMN "auth_provider" DROP NOT NULL;
  ALTER TABLE "test_scores" ADD COLUMN "title" varchar;
  ALTER TABLE "test_scores" ADD COLUMN "exam_id" integer;
  ALTER TABLE "test_scores" ADD COLUMN "total_duration" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "rank" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "total_questions" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "attempted_questions" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "wrong_questions" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "accuracy_rate" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "percentile" numeric;
  ALTER TABLE "test_scores" ADD COLUMN "project_id" integer;
  ALTER TABLE "test_scores" ADD COLUMN "generate_slug" boolean DEFAULT true;
  ALTER TABLE "test_scores" ADD COLUMN "slug" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "exams_id" integer;
  UPDATE "test_scores"
    SET "title" = COALESCE(NULLIF(trim("exam_name"), ''), 'Untitled Test'),
        "slug" = COALESCE(
          NULLIF(trim("slug"), ''),
          trim(both '-' from lower(regexp_replace(COALESCE(NULLIF(trim("exam_name"), ''), 'test'), '[^a-zA-Z0-9]+', '-', 'g'))) || '-' || "id"::text
        )
    WHERE "title" IS NULL OR "slug" IS NULL;
  ALTER TABLE "test_scores" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "test_scores" ALTER COLUMN "slug" SET NOT NULL;
  ALTER TABLE "exams" ADD CONSTRAINT "exams_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "exams_owner_idx" ON "exams" USING btree ("owner_id");
  CREATE UNIQUE INDEX "exams_slug_idx" ON "exams" USING btree ("slug");
  CREATE INDEX "exams_updated_at_idx" ON "exams" USING btree ("updated_at");
  CREATE INDEX "exams_created_at_idx" ON "exams" USING btree ("created_at");
  ALTER TABLE "test_scores" ADD CONSTRAINT "test_scores_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "test_scores" ADD CONSTRAINT "test_scores_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_exams_fk" FOREIGN KEY ("exams_id") REFERENCES "public"."exams"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "test_scores_exam_idx" ON "test_scores" USING btree ("exam_id");
  CREATE INDEX "test_scores_project_idx" ON "test_scores" USING btree ("project_id");
  CREATE UNIQUE INDEX "test_scores_slug_idx" ON "test_scores" USING btree ("slug");
  CREATE INDEX "payload_locked_documents_rels_exams_id_idx" ON "payload_locked_documents_rels" USING btree ("exams_id");
  INSERT INTO "exams" ("title", "short_code", "default_duration", "default_full_marks", "is_system", "slug")
  SELECT v.title, v.short_code, v.default_duration, v.default_full_marks, true, v.slug
  FROM (VALUES
    ('JEE Main', 'JEEM', 180, 300, 'jee-main'),
    ('JEE Advanced', 'JEEA', 180, 180, 'jee-advanced'),
    ('GATE', 'GATE', 180, 100, 'gate'),
    ('NEET UG', 'NEET', 200, 720, 'neet-ug'),
    ('CAT', 'CAT', 120, 198, 'cat'),
    ('General Assessment', 'GEN', 60, 100, 'general-assessment')
  ) AS v(title, short_code, default_duration, default_full_marks, slug)
  WHERE NOT EXISTS (SELECT 1 FROM "exams" e WHERE e."slug" = v.slug);
  INSERT INTO "categories" ("title", "type", "color", "slug")
  SELECT v.title, 'exam'::enum_categories_type, v.color, v.slug
  FROM (VALUES
    ('Full Length Mock', '#00f0ff', 'full-length-mock'),
    ('Sectional Test', '#a855f7', 'sectional-test'),
    ('Topic Quiz', '#10b981', 'topic-quiz'),
    ('Previous Year (PYQ)', '#f59e0b', 'previous-year-pyq')
  ) AS v(title, color, slug)
  WHERE NOT EXISTS (SELECT 1 FROM "categories" c WHERE c."slug" = v.slug);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "exams" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "exams" CASCADE;
  ALTER TABLE "test_scores" DROP CONSTRAINT "test_scores_exam_id_exams_id_fk";
  
  ALTER TABLE "test_scores" DROP CONSTRAINT "test_scores_project_id_projects_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_exams_fk";
  
  DROP INDEX "test_scores_exam_idx";
  DROP INDEX "test_scores_project_idx";
  DROP INDEX "test_scores_slug_idx";
  DROP INDEX "payload_locked_documents_rels_exams_id_idx";
  ALTER TABLE "test_scores" ALTER COLUMN "exam_name" SET NOT NULL;
  ALTER TABLE "test_scores" ALTER COLUMN "subject" SET NOT NULL;
  ALTER TABLE "users" ALTER COLUMN "auth_provider" SET NOT NULL;
  ALTER TABLE "test_scores" DROP COLUMN "title";
  ALTER TABLE "test_scores" DROP COLUMN "exam_id";
  ALTER TABLE "test_scores" DROP COLUMN "total_duration";
  ALTER TABLE "test_scores" DROP COLUMN "rank";
  ALTER TABLE "test_scores" DROP COLUMN "total_questions";
  ALTER TABLE "test_scores" DROP COLUMN "attempted_questions";
  ALTER TABLE "test_scores" DROP COLUMN "wrong_questions";
  ALTER TABLE "test_scores" DROP COLUMN "accuracy_rate";
  ALTER TABLE "test_scores" DROP COLUMN "percentile";
  ALTER TABLE "test_scores" DROP COLUMN "project_id";
  ALTER TABLE "test_scores" DROP COLUMN "generate_slug";
  ALTER TABLE "test_scores" DROP COLUMN "slug";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "exams_id";`)
}
