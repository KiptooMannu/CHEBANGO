CREATE TABLE IF NOT EXISTS "farmer_performance_summary" (
	"id" serial PRIMARY KEY NOT NULL,
	"farmer_id" integer NOT NULL,
	"year" integer NOT NULL,
	"month" integer,
	"total_kg" numeric(12, 2) DEFAULT '0',
	"deliveries_count" integer DEFAULT 0,
	"avg_quality" real,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "unique_farmer_year_month" UNIQUE("farmer_id","year","month")
);
--> statement-breakpoint
ALTER TABLE "staff_performance_metrics" ADD COLUMN "period_type" varchar(20) DEFAULT 'weekly' NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "farmer_performance_summary" ADD CONSTRAINT "farmer_performance_summary_farmer_id_farmers_farmer_id_fk" FOREIGN KEY ("farmer_id") REFERENCES "public"."farmers"("farmer_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "staff_performance_metrics" ADD CONSTRAINT "unique_user_metric_period_type" UNIQUE("user_id","metric_type","period_start","period_type");