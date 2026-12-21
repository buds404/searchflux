-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "EngineId" AS ENUM ('gemini', 'openai', 'perplexity', 'aio');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('queued', 'running', 'done', 'failed');

-- CreateEnum
CREATE TYPE "RunTrigger" AS ENUM ('manual', 'scheduled');

-- CreateEnum
CREATE TYPE "SampleStatus" AS ENUM ('ok', 'error', 'rate_limited');

-- CreateEnum
CREATE TYPE "PromptSource" AS ENUM ('suggested', 'custom');

-- CreateEnum
CREATE TYPE "FixKind" AS ENUM ('comparison_page', 'faq', 'schema', 'outreach', 'content');

-- CreateEnum
CREATE TYPE "FixStatus" AS ENUM ('open', 'approved', 'dismissed');

-- CreateTable
CREATE TABLE "brands" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "engines" "EngineId"[] DEFAULT ARRAY['gemini', 'openai', 'perplexity', 'aio']::"EngineId"[],
    "demo" BOOLEAN NOT NULL DEFAULT true,
    "runs_per_prompt" INTEGER NOT NULL DEFAULT 3,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competitors" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,

    CONSTRAINT "competitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prompts" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "intent" TEXT NOT NULL DEFAULT 'discovery',
    "source" "PromptSource" NOT NULL DEFAULT 'suggested',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "runs" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'queued',
    "trigger" "RunTrigger" NOT NULL DEFAULT 'manual',
    "engines" "EngineId"[],
    "runs_per_prompt" INTEGER NOT NULL,
    "planned" INTEGER NOT NULL DEFAULT 0,
    "completed" INTEGER NOT NULL DEFAULT 0,
    "cost_micros" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "samples" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "prompt_id" UUID NOT NULL,
    "engine" "EngineId" NOT NULL,
    "model" TEXT NOT NULL,
    "simulated" BOOLEAN NOT NULL DEFAULT false,
    "attempt" INTEGER NOT NULL,
    "query" TEXT NOT NULL,
    "asked_at" TIMESTAMPTZ(3) NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "status" "SampleStatus" NOT NULL,
    "answer" TEXT NOT NULL DEFAULT '',
    "error" TEXT,
    "cost_micros" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "samples_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentions" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "sample_id" UUID NOT NULL,
    "competitor_id" UUID,
    "is_own" BOOLEAN NOT NULL,
    "position" INTEGER NOT NULL,
    "snippet" TEXT NOT NULL,

    CONSTRAINT "mentions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "citations" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "sample_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,

    CONSTRAINT "citations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fixes" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "rank" INTEGER NOT NULL,
    "kind" "FixKind" NOT NULL,
    "title" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "draft" TEXT NOT NULL,
    "status" "FixStatus" NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fixes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "brands_owner_id_idx" ON "brands"("owner_id");

-- CreateIndex
CREATE INDEX "competitors_brand_id_idx" ON "competitors"("brand_id");

-- CreateIndex
CREATE INDEX "prompts_brand_id_idx" ON "prompts"("brand_id");

-- CreateIndex
CREATE INDEX "runs_brand_id_created_at_idx" ON "runs"("brand_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "samples_brand_id_asked_at_idx" ON "samples"("brand_id", "asked_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "samples_run_id_prompt_id_engine_attempt_key" ON "samples"("run_id", "prompt_id", "engine", "attempt");

-- CreateIndex
CREATE INDEX "mentions_sample_id_idx" ON "mentions"("sample_id");

-- CreateIndex
CREATE INDEX "mentions_brand_id_idx" ON "mentions"("brand_id");

-- CreateIndex
CREATE INDEX "citations_sample_id_idx" ON "citations"("sample_id");

-- CreateIndex
CREATE INDEX "citations_brand_id_domain_idx" ON "citations"("brand_id", "domain");

-- CreateIndex
CREATE INDEX "fixes_brand_id_run_id_idx" ON "fixes"("brand_id", "run_id");

-- AddForeignKey
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "runs" ADD CONSTRAINT "runs_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "samples" ADD CONSTRAINT "samples_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "samples" ADD CONSTRAINT "samples_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "samples" ADD CONSTRAINT "samples_prompt_id_fkey" FOREIGN KEY ("prompt_id") REFERENCES "prompts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentions" ADD CONSTRAINT "mentions_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentions" ADD CONSTRAINT "mentions_sample_id_fkey" FOREIGN KEY ("sample_id") REFERENCES "samples"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentions" ADD CONSTRAINT "mentions_competitor_id_fkey" FOREIGN KEY ("competitor_id") REFERENCES "competitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citations" ADD CONSTRAINT "citations_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citations" ADD CONSTRAINT "citations_sample_id_fkey" FOREIGN KEY ("sample_id") REFERENCES "samples"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fixes" ADD CONSTRAINT "fixes_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fixes" ADD CONSTRAINT "fixes_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

