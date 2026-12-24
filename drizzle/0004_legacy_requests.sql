CREATE TABLE "legacy_exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"number" text NOT NULL,
	"name" text NOT NULL,
	"materials" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legacy_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"period_code" text NOT NULL,
	"session_date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"lab_name" text NOT NULL,
	"professor_name" text NOT NULL,
	"career_name" text NOT NULL,
	"subject_name" text NOT NULL,
	"students" integer NOT NULL,
	"teams" integer NOT NULL,
	"exercise_id" text NOT NULL,
	"note" text,
	"changes" jsonb NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "legacy_requests" ADD CONSTRAINT "legacy_requests_exercise_id_legacy_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."legacy_exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "legacy_requests_period_code_idx" ON "legacy_requests" USING btree ("period_code");