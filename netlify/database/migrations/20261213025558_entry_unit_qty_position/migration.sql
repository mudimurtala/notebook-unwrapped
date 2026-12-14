ALTER TABLE "entries" ADD COLUMN "unit" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ALTER COLUMN "qty" SET DATA TYPE double precision USING "qty"::double precision;