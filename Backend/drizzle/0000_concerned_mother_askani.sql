CREATE TYPE "public"."account_status" AS ENUM('active', 'inactive', 'locked', 'pending_first_login');--> statement-breakpoint
CREATE TYPE "public"."alert_status" AS ENUM('pending', 'acknowledged', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."alert_type" AS ENUM('supply_decline', 'inactive', 'quality_drop', 'gap_non_compliance');--> statement-breakpoint
CREATE TYPE "public"."audit_action" AS ENUM('login', 'logout', 'create', 'update', 'delete', 'password_reset', 'account_lock', 'account_activate', 'account_deactivate');--> statement-breakpoint
CREATE TYPE "public"."complaint_priority" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "public"."complaint_status" AS ENUM('open', 'in_progress', 'resolved', 'closed');--> statement-breakpoint
CREATE TYPE "public"."interaction_type" AS ENUM('farm_visit', 'buying_center_discussion', 'complaint', 'follow_up_visit', 'campaign_activity');--> statement-breakpoint
CREATE TYPE "public"."issue_type" AS ENUM('payment_delay', 'fertilizer', 'pest', 'weather', 'service', 'competitor');--> statement-breakpoint
CREATE TYPE "public"."loyalty_tier" AS ENUM('bronze', 'silver', 'gold', 'platinum');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."performance_metric_type" AS ENUM('volume_handled_kg', 'complaint_resolution_time_hrs', 'farmer_retention_rate', 'visit_frequency_days', 'follow_up_completion_rate', 'farmer_improvement_rate');--> statement-breakpoint
CREATE TYPE "public"."quality_grade" AS ENUM('A', 'B', 'C', 'D');--> statement-breakpoint
CREATE TYPE "public"."quality_trend" AS ENUM('improving', 'stable', 'declining');--> statement-breakpoint
CREATE TYPE "public"."supply_status" AS ENUM('active', 'seasonal', 'declining', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('clerk', 'extension_officer', 'admin');--> statement-breakpoint
CREATE TYPE "public"."visit_purpose" AS ENUM('routine_check', 'complaint_follow_up', 'training', 'assessment');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "alerts" (
	"alert_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"alert_type" "alert_type" NOT NULL,
	"severity" varchar(20) NOT NULL,
	"description" text NOT NULL,
	"alert_status" "alert_status" DEFAULT 'pending',
	"resolved_by_id" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "attachments" (
	"attachment_id" serial PRIMARY KEY NOT NULL,
	"entity_type" varchar(50) NOT NULL,
	"entity_id" integer NOT NULL,
	"file_url" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_logs" (
	"log_id" serial PRIMARY KEY NOT NULL,
	"performed_by_id" integer,
	"action" "audit_action" NOT NULL,
	"table_name" varchar(100),
	"record_id" varchar(100),
	"previous_values" text,
	"new_values" text,
	"ip_address" varchar(50),
	"user_agent" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auth" (
	"auth_id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"is_temporary_password" boolean DEFAULT true,
	"temporary_password_expires_at" timestamp,
	"login_attempts" integer DEFAULT 0,
	"locked_until" timestamp,
	"refresh_token" text,
	"refresh_token_expires_at" timestamp,
	"password_reset_token" varchar(255),
	"password_reset_expires_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "buying_centers" (
	"center_id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"region" varchar(255) NOT NULL,
	"location" text,
	"contact_phone" varchar(20),
	"manager_id" integer,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "complaint_comments" (
	"comment_id" serial PRIMARY KEY NOT NULL,
	"complaint_id" integer NOT NULL,
	"author_id" integer,
	"comment" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "complaints" (
	"complaint_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"logged_by_id" integer,
	"assigned_to_id" integer,
	"issue_type" "issue_type" NOT NULL,
	"priority" "complaint_priority" DEFAULT 'medium' NOT NULL,
	"status" "complaint_status" DEFAULT 'open' NOT NULL,
	"description" text NOT NULL,
	"resolution" text,
	"photo_url" varchar(500),
	"escalated_at" timestamp,
	"resolved_at" timestamp,
	"resolution_time_hours" real,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "deliveries" (
	"delivery_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"buying_center_id" integer,
	"delivery_date" date NOT NULL,
	"kg" numeric(10, 2) NOT NULL,
	"quality_grade" "quality_grade" NOT NULL,
	"payment_status" "payment_status" DEFAULT 'pending',
	"payment_amount" numeric(12, 2),
	"payment_date" date,
	"recorded_by_id" integer,
	"notes" text,
	"season" varchar(20),
	"idempotency_key" varchar(255),
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "deliveries_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "extension_visits" (
	"visit_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"officer_id" integer NOT NULL,
	"visit_date" date NOT NULL,
	"purpose" "visit_purpose" NOT NULL,
	"observations" text,
	"advice_given" text,
	"recommended_action" text,
	"gap_score_before" integer,
	"gap_score_after" integer,
	"follow_up_required" boolean DEFAULT false,
	"follow_up_date" date,
	"follow_up_outcome" text,
	"follow_up_completed" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "farmer_challenges" (
	"challenge_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"reported_by_id" integer,
	"challenge_type" varchar(100) NOT NULL,
	"severity" varchar(20) DEFAULT 'medium' NOT NULL,
	"description" text,
	"status" varchar(50) DEFAULT 'open',
	"resolution" text,
	"reported_date" date NOT NULL,
	"resolved_date" date,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "farmers" (
	"farmer_id" serial PRIMARY KEY NOT NULL,
	"farmer_code" varchar(30) NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"national_id" varchar(50) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"alternate_phone" varchar(20),
	"date_of_birth" date,
	"gender" varchar(10),
	"village" varchar(255),
	"route" varchar(255) NOT NULL,
	"region" varchar(255),
	"gps_latitude" numeric(10, 7),
	"gps_longitude" numeric(10, 7),
	"total_farm_area" real,
	"tea_hectarage" real,
	"tea_variety" varchar(100),
	"year_of_planting" integer,
	"number_of_tea_bushes" integer,
	"bank_name" varchar(100),
	"bank_account_number" varchar(50),
	"mobile_money" varchar(50),
	"gap_score" integer DEFAULT 0,
	"avg_monthly_supply" real DEFAULT 0,
	"supply_consistency_score" real DEFAULT 0,
	"quality_grade_trend" "quality_trend" DEFAULT 'stable',
	"supply_status" "supply_status" DEFAULT 'active',
	"loyalty_tier" "loyalty_tier" DEFAULT 'bronze',
	"last_delivery_date" date,
	"total_deliveries_this_year" integer DEFAULT 0,
	"seasonal_pattern" varchar(50),
	"buying_center_id" integer,
	"registered_by_id" integer,
	"is_active" boolean DEFAULT true,
	"risk_flag" boolean DEFAULT false,
	"risk_reason" text,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "farmers_farmer_code_unique" UNIQUE("farmer_code"),
	CONSTRAINT "farmers_national_id_unique" UNIQUE("national_id"),
	CONSTRAINT "farmers_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "incentives" (
	"incentive_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"granted_by_id" integer,
	"incentive_type" varchar(100) NOT NULL,
	"description" text,
	"value" numeric(12, 2),
	"granted_date" date NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "interaction_logs" (
	"log_id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"user_id" integer,
	"interaction_type" "interaction_type" NOT NULL,
	"description" text,
	"notes" text,
	"related_entity_type" varchar(50),
	"related_entity_id" integer,
	"interaction_date" timestamp DEFAULT now(),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "staff_performance_metrics" (
	"metric_id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"metric_type" "performance_metric_type" NOT NULL,
	"metric_value" numeric(10, 2),
	"period_start" date,
	"period_end" date,
	"calculated_at" timestamp DEFAULT now(),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "training_attendance" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"farmer_id" integer NOT NULL,
	"attended" boolean DEFAULT true
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "training_sessions" (
	"session_id" serial PRIMARY KEY NOT NULL,
	"topic" varchar(255) NOT NULL,
	"location" varchar(255),
	"facilitator_id" integer,
	"session_date" date NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_buying_centers" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"center_id" integer NOT NULL,
	"assigned_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"user_id" serial PRIMARY KEY NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"contact_phone" varchar(20),
	"role" "user_role" DEFAULT 'clerk' NOT NULL,
	"account_status" "account_status" DEFAULT 'pending_first_login' NOT NULL,
	"region" varchar(255),
	"profile_image" varchar(255),
	"total_farmer_visits" integer DEFAULT 0,
	"total_complaints_resolved" integer DEFAULT 0,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "alerts" ADD CONSTRAINT "alerts_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "alerts" ADD CONSTRAINT "alerts_resolved_by_id_users_user_id_fk" FOREIGN KEY ("resolved_by_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_performed_by_id_users_user_id_fk" FOREIGN KEY ("performed_by_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auth" ADD CONSTRAINT "auth_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "buying_centers" ADD CONSTRAINT "buying_centers_manager_id_users_user_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaint_comments" ADD CONSTRAINT "complaint_comments_complaint_id_complaints_complaint_id_fk" FOREIGN KEY ("complaint_id") REFERENCES "public"."complaints"("complaint_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaint_comments" ADD CONSTRAINT "complaint_comments_author_id_users_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_logged_by_id_users_user_id_fk" FOREIGN KEY ("logged_by_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_assigned_to_id_users_user_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_buying_center_id_buying_centers_center_id_fk" FOREIGN KEY ("buying_center_id") REFERENCES "public"."buying_centers"("center_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_recorded_by_id_users_user_id_fk" FOREIGN KEY ("recorded_by_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "extension_visits" ADD CONSTRAINT "extension_visits_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "extension_visits" ADD CONSTRAINT "extension_visits_officer_id_users_user_id_fk" FOREIGN KEY ("officer_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "farmer_challenges" ADD CONSTRAINT "farmer_challenges_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "farmer_challenges" ADD CONSTRAINT "farmer_challenges_reported_by_id_users_user_id_fk" FOREIGN KEY ("reported_by_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "farmers" ADD CONSTRAINT "farmers_buying_center_id_buying_centers_center_id_fk" FOREIGN KEY ("buying_center_id") REFERENCES "public"."buying_centers"("center_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "farmers" ADD CONSTRAINT "farmers_registered_by_id_users_user_id_fk" FOREIGN KEY ("registered_by_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "incentives" ADD CONSTRAINT "incentives_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "incentives" ADD CONSTRAINT "incentives_granted_by_id_users_user_id_fk" FOREIGN KEY ("granted_by_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "interaction_logs" ADD CONSTRAINT "interaction_logs_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "interaction_logs" ADD CONSTRAINT "interaction_logs_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "staff_performance_metrics" ADD CONSTRAINT "staff_performance_metrics_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "training_attendance" ADD CONSTRAINT "training_attendance_session_id_training_sessions_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."training_sessions"("session_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "training_attendance" ADD CONSTRAINT "training_attendance_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_facilitator_id_users_user_id_fk" FOREIGN KEY ("facilitator_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_buying_centers" ADD CONSTRAINT "user_buying_centers_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_buying_centers" ADD CONSTRAINT "user_buying_centers_center_id_buying_centers_center_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."buying_centers"("center_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_deliveries_idempotency" ON "deliveries" USING btree ("idempotency_key");