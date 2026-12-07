-- ===========================================================================
-- 2026-12-04: Allow fractional plots on a sale (e.g. half plot = 0.5)
--
-- sales."unitsSold" was INTEGER, so a half-plot sale could only be stored and
-- receipted as 1 plot. Widen it to DOUBLE PRECISION (Prisma Float). Every
-- existing integer value converts exactly. Idempotent.
--
-- Run against EVERY tenant schema BEFORE deploying the backend that includes
-- this change.
-- ===========================================================================
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'sales'
      AND column_name = 'unitsSold' AND data_type <> 'double precision'
  ) THEN
    ALTER TABLE "sales" ALTER COLUMN "unitsSold" TYPE DOUBLE PRECISION;
  END IF;
END $$;

ALTER TABLE "sales" ALTER COLUMN "unitsSold" SET DEFAULT 1;

COMMIT;
