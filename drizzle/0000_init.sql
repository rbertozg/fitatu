CREATE TYPE "public"."habit_type" AS ENUM('boolean', 'number', 'auto_kcal', 'auto_protein', 'auto_workout');--> statement-breakpoint
CREATE TYPE "public"."meal_type" AS ENUM('breakfast', 'lunch', 'dinner', 'snack');--> statement-breakpoint
CREATE TYPE "public"."product_source" AS ENUM('manual', 'openfoodfacts');--> statement-breakpoint
CREATE TYPE "public"."workout_session_status" AS ENUM('in_progress', 'completed');--> statement-breakpoint
CREATE TABLE "body_metrics" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"weight_kg" double precision NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"muscle_group" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"meal_type" "meal_type" NOT NULL,
	"product_id" text,
	"product_name_snapshot" text NOT NULL,
	"grams" double precision,
	"kcal" double precision NOT NULL,
	"protein_g" double precision NOT NULL,
	"carbs_g" double precision NOT NULL,
	"fat_g" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goal_history" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"effective_from" date NOT NULL,
	"daily_kcal_target" integer NOT NULL,
	"protein_target_g" integer NOT NULL,
	"carbs_target_g" integer NOT NULL,
	"fat_target_g" integer NOT NULL,
	"kcal_tolerance" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "habit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"habit_id" text NOT NULL,
	"date" date NOT NULL,
	"value" double precision DEFAULT 0 NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"skipped" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"icon" text DEFAULT 'circle-check' NOT NULL,
	"type" "habit_type" DEFAULT 'boolean' NOT NULL,
	"target_value" double precision DEFAULT 1 NOT NULL,
	"unit" text,
	"active_days" integer[] DEFAULT '{1,2,3,4,5,6,7}' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_date" date NOT NULL,
	"archived_date" date
);
--> statement-breakpoint
CREATE TABLE "meal_template_items" (
	"id" text PRIMARY KEY NOT NULL,
	"template_id" text NOT NULL,
	"product_id" text NOT NULL,
	"grams" double precision NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"barcode" text,
	"kcal_per_100g" double precision NOT NULL,
	"protein_per_100g" double precision NOT NULL,
	"carbs_per_100g" double precision NOT NULL,
	"fat_per_100g" double precision NOT NULL,
	"serving_name" text,
	"serving_grams" double precision,
	"is_favorite" boolean DEFAULT false NOT NULL,
	"source" "product_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rest_days" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"display_name" text NOT NULL,
	"daily_kcal_target" integer DEFAULT 2400 NOT NULL,
	"protein_target_g" integer DEFAULT 160 NOT NULL,
	"carbs_target_g" integer DEFAULT 260 NOT NULL,
	"fat_target_g" integer DEFAULT 75 NOT NULL,
	"kcal_tolerance" integer DEFAULT 150 NOT NULL,
	"weekly_workout_target" integer DEFAULT 4 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "workout_plan_exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"exercise_id" text NOT NULL,
	"target_sets" integer DEFAULT 3 NOT NULL,
	"target_reps_min" integer DEFAULT 8 NOT NULL,
	"target_reps_max" integer DEFAULT 12 NOT NULL,
	"rest_seconds" integer,
	"order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"plan_id" text,
	"name" text NOT NULL,
	"status" "workout_session_status" DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "workout_sets" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"exercise_id" text NOT NULL,
	"exercise_order" integer DEFAULT 0 NOT NULL,
	"set_number" integer NOT NULL,
	"weight_kg" double precision DEFAULT 0 NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"is_warmup" boolean DEFAULT false NOT NULL,
	"is_pr" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "food_logs" ADD CONSTRAINT "food_logs_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_logs" ADD CONSTRAINT "habit_logs_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_template_items" ADD CONSTRAINT "meal_template_items_template_id_meal_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."meal_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_template_items" ADD CONSTRAINT "meal_template_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_plan_exercises" ADD CONSTRAINT "workout_plan_exercises_plan_id_workout_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."workout_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_plan_exercises" ADD CONSTRAINT "workout_plan_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sessions" ADD CONSTRAINT "workout_sessions_plan_id_workout_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."workout_plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD CONSTRAINT "workout_sets_session_id_workout_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."workout_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD CONSTRAINT "workout_sets_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "body_metrics_user_date_uq" ON "body_metrics" USING btree ("user_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_user_name_uq" ON "exercises" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX "food_logs_user_date_idx" ON "food_logs" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "food_logs_product_idx" ON "food_logs" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "goal_history_user_date_uq" ON "goal_history" USING btree ("user_id","effective_from");--> statement-breakpoint
CREATE UNIQUE INDEX "habit_logs_habit_date_uq" ON "habit_logs" USING btree ("habit_id","date");--> statement-breakpoint
CREATE INDEX "habit_logs_user_date_idx" ON "habit_logs" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "habits_user_sort_idx" ON "habits" USING btree ("user_id","sort_order");--> statement-breakpoint
CREATE INDEX "meal_template_items_template_idx" ON "meal_template_items" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "meal_template_items_product_idx" ON "meal_template_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "meal_templates_user_idx" ON "meal_templates" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "products_user_name_idx" ON "products" USING btree ("user_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "products_user_barcode_uq" ON "products" USING btree ("user_id","barcode");--> statement-breakpoint
CREATE UNIQUE INDEX "rest_days_user_date_uq" ON "rest_days" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "workout_plan_exercises_plan_idx" ON "workout_plan_exercises" USING btree ("plan_id","order_index");--> statement-breakpoint
CREATE INDEX "workout_plan_exercises_exercise_idx" ON "workout_plan_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "workout_plans_user_idx" ON "workout_plans" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "workout_sessions_user_date_idx" ON "workout_sessions" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "workout_sessions_plan_idx" ON "workout_sessions" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workout_sessions_one_active_uq" ON "workout_sessions" USING btree ("user_id") WHERE "workout_sessions"."status" = 'in_progress';--> statement-breakpoint
CREATE INDEX "workout_sets_session_idx" ON "workout_sets" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "workout_sets_exercise_idx" ON "workout_sets" USING btree ("exercise_id");