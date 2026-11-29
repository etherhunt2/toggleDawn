import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_planners_plan_types" AS ENUM('flowchart', 'checklist', 'outline', 'mindmap', 'richtext', 'calendar', 'google-tasks', 'media', 'emoji', 'map', 'clock');
  CREATE TYPE "public"."enum_planners_category" AS ENUM('strategy', 'sprint', 'roadmap', 'brainstorm', 'study', 'habit', 'business', 'goals', 'general');
  CREATE TYPE "public"."enum_planners_status" AS ENUM('draft', 'published', 'archived');
  CREATE TABLE "planners_plan_types" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_planners_plan_types",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "planners_category" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_planners_category",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "planners" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"mission_id" integer,
  	"project_id" integer,
  	"status" "enum_planners_status" DEFAULT 'draft' NOT NULL,
  	"canvas_data" jsonb,
  	"rich_content" jsonb,
  	"color" varchar DEFAULT '#00f0ff',
  	"sort_order" numeric DEFAULT 0,
  	"owner_id" integer,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "planners_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "planners_id" integer;
  ALTER TABLE "planners_plan_types" ADD CONSTRAINT "planners_plan_types_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."planners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "planners_category" ADD CONSTRAINT "planners_category_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."planners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "planners" ADD CONSTRAINT "planners_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "planners" ADD CONSTRAINT "planners_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "planners" ADD CONSTRAINT "planners_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "planners_texts" ADD CONSTRAINT "planners_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."planners"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "planners_plan_types_order_idx" ON "planners_plan_types" USING btree ("order");
  CREATE INDEX "planners_plan_types_parent_idx" ON "planners_plan_types" USING btree ("parent_id");
  CREATE INDEX "planners_category_order_idx" ON "planners_category" USING btree ("order");
  CREATE INDEX "planners_category_parent_idx" ON "planners_category" USING btree ("parent_id");
  CREATE INDEX "planners_mission_idx" ON "planners" USING btree ("mission_id");
  CREATE INDEX "planners_project_idx" ON "planners" USING btree ("project_id");
  CREATE INDEX "planners_owner_idx" ON "planners" USING btree ("owner_id");
  CREATE UNIQUE INDEX "planners_slug_idx" ON "planners" USING btree ("slug");
  CREATE INDEX "planners_updated_at_idx" ON "planners" USING btree ("updated_at");
  CREATE INDEX "planners_created_at_idx" ON "planners" USING btree ("created_at");
  CREATE INDEX "planners_texts_order_parent" ON "planners_texts" USING btree ("order","parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_planners_fk" FOREIGN KEY ("planners_id") REFERENCES "public"."planners"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_planners_id_idx" ON "payload_locked_documents_rels" USING btree ("planners_id");
  ALTER TABLE "projects" DROP COLUMN "planner_id";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "planners_plan_types" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "planners_category" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "planners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "planners_texts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "planners_plan_types" CASCADE;
  DROP TABLE "planners_category" CASCADE;
  DROP TABLE "planners" CASCADE;
  DROP TABLE "planners_texts" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_planners_fk";
  
  DROP INDEX "payload_locked_documents_rels_planners_id_idx";
  ALTER TABLE "projects" ADD COLUMN "planner_id" varchar;
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "planners_id";
  DROP TYPE "public"."enum_planners_plan_types";
  DROP TYPE "public"."enum_planners_category";
  DROP TYPE "public"."enum_planners_status";`)
}
