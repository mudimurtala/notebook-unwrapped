CREATE TYPE "entry_confidence" AS ENUM('sure', 'unsure');--> statement-breakpoint
CREATE TYPE "entry_kind" AS ENUM('sale', 'expense');--> statement-breakpoint
CREATE TYPE "page_source" AS ENUM('photo', 'voice');--> statement-breakpoint
CREATE TYPE "page_status" AS ENUM('reading', 'read', 'failed');--> statement-breakpoint
CREATE TYPE "story_language" AS ENUM('pidgin', 'english');--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"day" date PRIMARY KEY,
	"calls" integer DEFAULT 0 NOT NULL,
	"est_credits" real DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"notebook_id" uuid NOT NULL,
	"page_id" uuid,
	"entry_date" date,
	"item" text NOT NULL,
	"qty" integer,
	"unit_price_kobo" bigint,
	"amount_kobo" bigint NOT NULL,
	"kind" "entry_kind" DEFAULT 'sale'::"entry_kind" NOT NULL,
	"confidence" "entry_confidence" DEFAULT 'unsure'::"entry_confidence" NOT NULL,
	"confirmed" boolean DEFAULT false NOT NULL,
	"raw_line" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebooks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL UNIQUE,
	"shop_name" text NOT NULL,
	"owner_key_hash" text NOT NULL,
	"language" "story_language" DEFAULT 'pidgin'::"story_language" NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"notebook_id" uuid NOT NULL,
	"source" "page_source" NOT NULL,
	"status" "page_status" DEFAULT 'reading'::"page_status" NOT NULL,
	"model" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"notebook_id" uuid NOT NULL,
	"facts_json" jsonb NOT NULL,
	"story_json" jsonb NOT NULL,
	"language" "story_language" NOT NULL,
	"model" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "entries_notebook_date_idx" ON "entries" ("notebook_id","entry_date");--> statement-breakpoint
CREATE INDEX "pages_notebook_idx" ON "pages" ("notebook_id");--> statement-breakpoint
CREATE INDEX "reviews_notebook_idx" ON "reviews" ("notebook_id");--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_notebook_id_notebooks_id_fkey" FOREIGN KEY ("notebook_id") REFERENCES "notebooks"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_page_id_pages_id_fkey" FOREIGN KEY ("page_id") REFERENCES "pages"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_notebook_id_notebooks_id_fkey" FOREIGN KEY ("notebook_id") REFERENCES "notebooks"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_notebook_id_notebooks_id_fkey" FOREIGN KEY ("notebook_id") REFERENCES "notebooks"("id") ON DELETE CASCADE;