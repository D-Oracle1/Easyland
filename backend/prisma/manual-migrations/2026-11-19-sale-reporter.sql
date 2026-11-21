-- ===========================================================================
-- 2026-11-19: Record who reported each sale, and staff personal sales
--
-- Adds sales."reportedById" (user who filed the report) and
-- sales."soldByStaffId" (staff member who personally made the sale).
-- Staff now only see sales they reported or sold, so this must exist first.
-- Also creates "staff_commissions": commission a staff member earns on their
-- personal sales (one row per payment), paid through payroll.
-- Additive and idempotent. Existing sales keep NULL (reporter unknown):
-- they stay visible to admins but no longer to staff.
--
-- Run against EVERY tenant schema BEFORE deploying the backend that includes
-- these columns in schema.prisma.
-- ===========================================================================

BEGIN;

ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "reportedById" TEXT;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "soldByStaffId" TEXT;

DO $$ BEGIN
  ALTER TABLE "sales" ADD CONSTRAINT "sales_reportedById_fkey"
    FOREIGN KEY ("reportedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "sales" ADD CONSTRAINT "sales_soldByStaffId_fkey"
    FOREIGN KEY ("soldByStaffId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "sales_reportedById_idx" ON "sales"("reportedById");
CREATE INDEX IF NOT EXISTS "sales_soldByStaffId_idx" ON "sales"("soldByStaffId");

CREATE TABLE IF NOT EXISTS "staff_commissions" (
  "id"              TEXT NOT NULL,
  "saleId"          TEXT NOT NULL,
  "paymentId"       TEXT NOT NULL,
  "staffProfileId"  TEXT NOT NULL,
  "amount"          DECIMAL(15,2) NOT NULL,
  "rate"            DOUBLE PRECISION NOT NULL,
  "earnedAt"        TIMESTAMP(3) NOT NULL,
  "payrollRecordId" TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staff_commissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "staff_commissions_paymentId_key" ON "staff_commissions"("paymentId");
CREATE INDEX IF NOT EXISTS "staff_commissions_saleId_idx" ON "staff_commissions"("saleId");
CREATE INDEX IF NOT EXISTS "staff_commissions_staffProfileId_idx" ON "staff_commissions"("staffProfileId");
CREATE INDEX IF NOT EXISTS "staff_commissions_payrollRecordId_idx" ON "staff_commissions"("payrollRecordId");

DO $$ BEGIN
  ALTER TABLE "staff_commissions" ADD CONSTRAINT "staff_commissions_saleId_fkey"
    FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "staff_commissions" ADD CONSTRAINT "staff_commissions_paymentId_fkey"
    FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "staff_commissions" ADD CONSTRAINT "staff_commissions_staffProfileId_fkey"
    FOREIGN KEY ("staffProfileId") REFERENCES "staff_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "staff_commissions" ADD CONSTRAINT "staff_commissions_payrollRecordId_fkey"
    FOREIGN KEY ("payrollRecordId") REFERENCES "payroll_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMIT;
