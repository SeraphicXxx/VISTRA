-- Change audit_logs.changed_by from UUID to TEXT so it stores the
-- human-readable business identifier (patient_id or staff_id) instead
-- of the opaque auth.users UUID.
--
-- This makes the audit trail directly usable by the frontend without
-- needing to join back to STAFF/PATIENT for display names.

-- 1. Alter column type ----------------------------------------------------

ALTER TABLE audit_logs
    ALTER COLUMN changed_by TYPE TEXT
    USING changed_by::TEXT;

COMMENT ON COLUMN audit_logs.changed_by IS 'Business identifier of the actor (patient_id or staff_id). NULL for system/background jobs.';

-- 2. Update RLS policy ----------------------------------------------------
-- changed_by is now a business ID (e.g. "19630555-F", "STF-001"), not an
-- auth.users UUID. Staff can read all audit logs; patients see only their
-- own rows via changed_by matching their patient_id.

DROP POLICY IF EXISTS audit_logs_own_read ON audit_logs;

CREATE POLICY audit_logs_own_read ON audit_logs
    FOR SELECT
    TO authenticated
    USING (
        -- Staff members see all audit logs
        EXISTS (
            SELECT 1 FROM "STAFF"
            WHERE "STAFF".id = auth.uid()
        )
        OR changed_by = (
            SELECT "PATIENT".patient_id
            FROM "PATIENT"
            WHERE "PATIENT".id = auth.uid()
            LIMIT 1
        )
    );
