-- ===========================================================================
-- 2026-12-09: DP Maker (easylandng.com/dp) — creators, banners, participants
-- Additive and idempotent: new tables only, safe to run more than once.
-- ===========================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS "dp_creators" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "resetTokenHash" TEXT,
    "resetTokenExpires" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dp_creators_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "dp_creators_email_key" ON "dp_creators"("email");

CREATE TABLE IF NOT EXISTS "dp_banners" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "imageUrl" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "layout" JSONB NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "views" INTEGER NOT NULL DEFAULT 0,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dp_banners_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "dp_banners_slug_key" ON "dp_banners"("slug");
CREATE INDEX IF NOT EXISTS "dp_banners_creatorId_idx" ON "dp_banners"("creatorId");
CREATE INDEX IF NOT EXISTS "dp_banners_isPublished_isHidden_createdAt_idx" ON "dp_banners"("isPublished", "isHidden", "createdAt");

CREATE TABLE IF NOT EXISTS "dp_participants" (
    "id" TEXT NOT NULL,
    "bannerId" TEXT,
    "bannerTitle" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dp_participants_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "dp_participants_bannerId_idx" ON "dp_participants"("bannerId");
CREATE INDEX IF NOT EXISTS "dp_participants_email_idx" ON "dp_participants"("email");
CREATE INDEX IF NOT EXISTS "dp_participants_createdAt_idx" ON "dp_participants"("createdAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_banners_creatorId_fkey') THEN
    ALTER TABLE "dp_banners" ADD CONSTRAINT "dp_banners_creatorId_fkey"
      FOREIGN KEY ("creatorId") REFERENCES "dp_creators"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_participants_bannerId_fkey') THEN
    ALTER TABLE "dp_participants" ADD CONSTRAINT "dp_participants_bannerId_fkey"
      FOREIGN KEY ("bannerId") REFERENCES "dp_banners"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
