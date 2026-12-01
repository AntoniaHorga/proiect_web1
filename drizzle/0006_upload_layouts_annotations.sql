CREATE TABLE "annotations" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"fiscal_year" smallint NOT NULL,
	"view" text NOT NULL,
	"domeniu" text,
	"cod" text,
	"titlu" text,
	"articol" text,
	"body" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"moderated_at" timestamp with time zone,
	"moderated_by" integer,
	CONSTRAINT "annotations_view_check" CHECK ("annotations"."view" IN ('functional', 'economic')),
	CONSTRAINT "annotations_status_check" CHECK ("annotations"."status" IN ('pending', 'approved', 'rejected')),
	CONSTRAINT "annotations_body_length_check" CHECK (char_length(regexp_replace("annotations"."body", '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 10 AND 1000)
);
--> statement-breakpoint
CREATE TABLE "column_layouts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"layout" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "column_layouts_name_key" UNIQUE("name"),
	CONSTRAINT "column_layouts_name_check" CHECK (char_length(btrim("column_layouts"."name")) > 0),
	CONSTRAINT "column_layouts_name_length_check" CHECK (char_length("column_layouts"."name") <= 100)
);
--> statement-breakpoint
ALTER TABLE "annotations" ADD CONSTRAINT "annotations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "annotations" ADD CONSTRAINT "annotations_moderated_by_users_id_fk" FOREIGN KEY ("moderated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "annotations_node_idx" ON "annotations" USING btree ("fiscal_year","view","status");--> statement-breakpoint
CREATE INDEX "annotations_status_idx" ON "annotations" USING btree ("status","created_at");