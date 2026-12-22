-- Align FAMILY_MEDICAL_HISTORY with the live table and the backend write
-- path: one jsonb column, conditions, holds the list of conditions.
-- The live table already has this shape. This migration converts a
-- database that still has the old condition / other_condition text
-- columns. Every step is guarded, so it is safe on the live table.

ALTER TABLE public."FAMILY_MEDICAL_HISTORY"
    ADD COLUMN IF NOT EXISTS "conditions" jsonb;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'FAMILY_MEDICAL_HISTORY'
          AND column_name = 'condition'
    ) THEN
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'FAMILY_MEDICAL_HISTORY'
              AND column_name = 'other_condition'
        ) THEN
            UPDATE public."FAMILY_MEDICAL_HISTORY"
            SET "conditions" = to_jsonb(
                array_remove(ARRAY[condition, other_condition], NULL)
            )
            WHERE "conditions" IS NULL;
        ELSE
            UPDATE public."FAMILY_MEDICAL_HISTORY"
            SET "conditions" = to_jsonb(array_remove(ARRAY[condition], NULL))
            WHERE "conditions" IS NULL;
        END IF;

        ALTER TABLE public."FAMILY_MEDICAL_HISTORY"
            DROP COLUMN "condition";
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'FAMILY_MEDICAL_HISTORY'
          AND column_name = 'other_condition'
    ) THEN
        ALTER TABLE public."FAMILY_MEDICAL_HISTORY"
            DROP COLUMN "other_condition";
    END IF;
END $$;
