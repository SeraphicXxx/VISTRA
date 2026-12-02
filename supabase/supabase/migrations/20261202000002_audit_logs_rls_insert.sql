-- Allow authenticated users to INSERT their own audit log rows.
-- The app-level log_audit() (backend/app/services/audit.py) uses the
-- user-scoped Supabase client, so it needs INSERT permission via RLS.
--
-- Users can only insert rows where changed_by = auth.uid() (their own actions).
-- Service role can insert anything (already covered by audit_logs_service_insert).

GRANT INSERT ON audit_logs TO authenticated;

DROP POLICY IF EXISTS audit_logs_auth_insert ON audit_logs;
CREATE POLICY audit_logs_auth_insert ON audit_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (changed_by = auth.uid());
