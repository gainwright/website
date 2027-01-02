CREATE TABLE "calendar_links" (
	"event" text PRIMARY KEY NOT NULL,
	"person_id" text
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"position" bigint GENERATED ALWAYS AS IDENTITY (sequence name "conversations_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"person_id" text NOT NULL,
	"at" timestamp (3) with time zone NOT NULL,
	"kind" text NOT NULL,
	"direction" text DEFAULT '' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"source" text DEFAULT '' NOT NULL,
	"needs_reply" boolean DEFAULT false NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" text PRIMARY KEY NOT NULL,
	"position" bigint GENERATED ALWAYS AS IDENTITY (sequence name "people_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"company" text DEFAULT '' NOT NULL,
	"relationship" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"client_stage" text DEFAULT '' NOT NULL,
	"partner_stage" text DEFAULT '' NOT NULL,
	"emails" text[] DEFAULT '{}'::text[] NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"linkedin" text DEFAULT '' NOT NULL,
	"channel" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"date_sent" date,
	"follow_up" date
);
--> statement-breakpoint
CREATE TABLE "suggestions" (
	"id" text PRIMARY KEY NOT NULL,
	"position" bigint GENERATED ALWAYS AS IDENTITY (sequence name "suggestions_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"company" text DEFAULT '' NOT NULL,
	"why" text DEFAULT '' NOT NULL,
	"linkedin" text DEFAULT '' NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"near" text,
	"via" text DEFAULT '' NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"staff" integer,
	"ignored" boolean DEFAULT false NOT NULL,
	CONSTRAINT "suggestions_near" CHECK ("suggestions"."near" in ('connected', 'mutual', 'commented')),
	CONSTRAINT "suggestions_staff" CHECK ("suggestions"."staff" > 0)
);
--> statement-breakpoint
ALTER TABLE "calendar_links" ADD CONSTRAINT "calendar_links_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_person_source" ON "conversations" USING btree ("person_id","source");