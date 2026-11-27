CREATE TYPE "public"."exam_score_mode" AS ENUM('tri', 'hits');--> statement-breakpoint
ALTER TABLE "mock_exams" ADD COLUMN "score_mode" "exam_score_mode" DEFAULT 'tri' NOT NULL;--> statement-breakpoint
ALTER TABLE "mock_exams" ADD COLUMN "linguagens_hits" smallint;--> statement-breakpoint
ALTER TABLE "mock_exams" ADD COLUMN "humanas_hits" smallint;--> statement-breakpoint
ALTER TABLE "mock_exams" ADD COLUMN "natureza_hits" smallint;--> statement-breakpoint
ALTER TABLE "mock_exams" ADD COLUMN "matematica_hits" smallint;--> statement-breakpoint
ALTER TABLE "mock_exams" ADD CONSTRAINT "mock_exams_hits_range" CHECK (coalesce("mock_exams"."linguagens_hits", 0) BETWEEN 0 AND 45 AND coalesce("mock_exams"."humanas_hits", 0) BETWEEN 0 AND 45 AND coalesce("mock_exams"."natureza_hits", 0) BETWEEN 0 AND 45 AND coalesce("mock_exams"."matematica_hits", 0) BETWEEN 0 AND 45);--> statement-breakpoint
ALTER TABLE "mock_exams" ADD CONSTRAINT "mock_exams_hits_mode" CHECK ("mock_exams"."score_mode" = 'tri' OR ("mock_exams"."linguagens_hits" IS NOT NULL AND "mock_exams"."humanas_hits" IS NOT NULL AND "mock_exams"."natureza_hits" IS NOT NULL AND "mock_exams"."matematica_hits" IS NOT NULL));