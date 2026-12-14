-- Allow an authenticated caller to insert the audit row for their own action.
--
-- audit_logs.changed_by holds the business identifier (patient_id or
-- staff_id), not the auth UUID, so the old check (changed_by = auth.uid())
-- could never pass for a caller using its own client. Match the caller's
-- STAFF.staff_id / PATIENT.patient_id instead.
--
-- Existing rows are not changed, and the read policy (audit_logs_own_read)
-- stays as is, so every row stays readable.

DROP POLICY IF EXISTS audit_logs_auth_insert ON audit_logs;

CREATE POLICY audit_logs_auth_insert ON audit_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (
        changed_by IN (
            SELECT "STAFF".staff_id FROM "STAFF" WHERE "STAFF".id = auth.uid()
            UNION ALL
            SELECT "PATIENT".patient_id FROM "PATIENT" WHERE "PATIENT".id = auth.uid()
        )
    );
