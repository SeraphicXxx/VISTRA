-- Centralized audit trail for VISTRA.
-- Captures INSERT / UPDATE / DELETE on any table in a single generic table.
--
-- How changed_by / batch_id are populated:
--   The application (FastAPI) runs these inside the same transaction before
--   mutating data:
--     SET LOCAL app.current_user_id = '<auth user uuid>';
--     SET LOCAL app.request_id      = '<request/batch uuid>';
--   The trigger function below reads them via current_setting(...).
--
-- Usage example in Python:
--   supabase.rpc('exec_sql', { sql: "SET LOCAL app.current_user_id = '...'; SET LOCAL app.request_id = '...'; UPDATE PATIENT SET ..." })

-- 1. Table ---------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_name    TEXT NOT NULL,          -- UPPERCASE per VISTRA convention (PATIENT, STAFF, ...)
    record_id     TEXT NOT NULL,          -- Primary key of the modified row (uuid or bigint, stored as text)
    action_type   TEXT NOT NULL
        CHECK (action_type IN ('INSERT', 'UPDATE', 'DELETE')),
    old_data      JSONB,                  -- Row state before change (NULL on INSERT)
    new_data      JSONB,                  -- Row state after change  (NULL on DELETE)
    changed_by    UUID,                   -- auth.users.id who triggered the action
    batch_id      UUID,                   -- groups changes from a single request/transaction
    ip_address    INET,                   -- optional, set by app if available
    user_agent    TEXT,                   -- optional, set by app if available
    created_at    TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE audit_logs IS 'Centralized audit trail. One row per modified record.';
COMMENT ON COLUMN audit_logs.table_name IS 'Source table in UPPERCASE (e.g. PATIENT, STAFF, APPOINTMENT).';
COMMENT ON COLUMN audit_logs.record_id IS 'Primary key of the modified row in the source table (stored as text to support mixed uuid/bigint PKs).';
COMMENT ON COLUMN audit_logs.action_type IS 'INSERT, UPDATE, or DELETE.';
COMMENT ON COLUMN audit_logs.old_data IS 'Full row state before the change (NULL on INSERT).';
COMMENT ON COLUMN audit_logs.new_data IS 'Full row state after the change (NULL on DELETE).';
COMMENT ON COLUMN audit_logs.changed_by IS 'auth.users.id of the actor. NULL for system/background jobs.';
COMMENT ON COLUMN audit_logs.batch_id IS 'Correlation ID grouping all writes from a single request.';
COMMENT ON COLUMN audit_logs.ip_address IS 'Client IP (set by app via SET LOCAL app.ip_address).';
COMMENT ON COLUMN audit_logs.user_agent IS 'Client user agent (set by app via SET LOCAL app.user_agent).';

-- 2. Indexes -------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record
    ON audit_logs(table_name, record_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON audit_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_changed_by
    ON audit_logs(changed_by);

CREATE INDEX IF NOT EXISTS idx_audit_logs_batch_id
    ON audit_logs(batch_id)
    WHERE batch_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type
    ON audit_logs(action_type);

-- 3. Generic trigger function --------------------------------------------

CREATE OR REPLACE FUNCTION trg_audit_log()
RETURNS TRIGGER AS $$
DECLARE
    v_table_name   TEXT := TG_TABLE_NAME;
    v_record_id    TEXT;
    v_old_data     JSONB;
    v_new_data     JSONB;
    v_changed_by   UUID;
    v_batch_id     UUID;
BEGIN
    -- Extract primary key value. Assumes the first column of the PK is a UUID
    -- named 'id'. Adjust if a table uses a different PK column.
    IF TG_OP = 'DELETE' THEN
        v_record_id := OLD.id::TEXT;
        v_old_data  := to_jsonb(OLD);
        v_new_data  := NULL;
    ELSIF TG_OP = 'INSERT' THEN
        v_record_id := NEW.id::TEXT;
        v_old_data  := NULL;
        v_new_data  := to_jsonb(NEW);
    ELSIF TG_OP = 'UPDATE' THEN
        v_record_id := NEW.id::TEXT;
        v_old_data  := to_jsonb(OLD);
        v_new_data  := to_jsonb(NEW);
    END IF;

    -- Read context set by the application inside the same transaction.
    v_changed_by := NULLIF(current_setting('app.current_user_id', true), '')::UUID;
    v_batch_id   := NULLIF(current_setting('app.request_id',   true), '')::UUID;

    INSERT INTO audit_logs (
        table_name, record_id, action_type,
        old_data, new_data,
        changed_by, batch_id,
        ip_address, user_agent
    ) VALUES (
        v_table_name, v_record_id, TG_OP,
        v_old_data, v_new_data,
        v_changed_by, v_batch_id,
        NULLIF(current_setting('app.ip_address', true), '')::INET,
        NULLIF(current_setting('app.user_agent', true), '')
    );

    RETURN NULL; -- row-level trigger AFTER; return value ignored
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Attach triggers to VISTRA tables -------------------------------------
-- Table names are UPPERCASE. Add more tables as needed.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'PATIENT') THEN
        DROP TRIGGER IF EXISTS trg_audit_patient ON "PATIENT";
        CREATE TRIGGER trg_audit_patient
            AFTER INSERT OR UPDATE OR DELETE ON "PATIENT"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'STAFF') THEN
        DROP TRIGGER IF EXISTS trg_audit_staff ON "STAFF";
        CREATE TRIGGER trg_audit_staff
            AFTER INSERT OR UPDATE OR DELETE ON "STAFF"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'APPOINTMENT') THEN
        DROP TRIGGER IF EXISTS trg_audit_appointment ON "APPOINTMENT";
        CREATE TRIGGER trg_audit_appointment
            AFTER INSERT OR UPDATE OR DELETE ON "APPOINTMENT"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'DENTAL_VISIT') THEN
        DROP TRIGGER IF EXISTS trg_audit_dental_visit ON "DENTAL_VISIT";
        CREATE TRIGGER trg_audit_dental_visit
            AFTER INSERT OR UPDATE OR DELETE ON "DENTAL_VISIT"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'PATIENT_PROFILE') THEN
        DROP TRIGGER IF EXISTS trg_audit_patient_profile ON "PATIENT_PROFILE";
        CREATE TRIGGER trg_audit_patient_profile
            AFTER INSERT OR UPDATE OR DELETE ON "PATIENT_PROFILE"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'MEDICAL_VISIT') THEN
        DROP TRIGGER IF EXISTS trg_audit_medical_visit ON "MEDICAL_VISIT";
        CREATE TRIGGER trg_audit_medical_visit
            AFTER INSERT OR UPDATE OR DELETE ON "MEDICAL_VISIT"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'PATIENT_ATTACHMENTS') THEN
        DROP TRIGGER IF EXISTS trg_audit_patient_attachments ON "PATIENT_ATTACHMENTS";
        CREATE TRIGGER trg_audit_patient_attachments
            AFTER INSERT OR UPDATE OR DELETE ON "PATIENT_ATTACHMENTS"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'STAFF_PERMISSIONS') THEN
        DROP TRIGGER IF EXISTS trg_audit_staff_permissions ON "STAFF_PERMISSIONS";
        CREATE TRIGGER trg_audit_staff_permissions
            AFTER INSERT OR UPDATE OR DELETE ON "STAFF_PERMISSIONS"
            FOR EACH ROW EXECUTE FUNCTION trg_audit_log();
    END IF;
END $$;

-- 5. Row Level Security ----------------------------------------------------
-- Service role / app user bypasses RLS (Supabase default).
-- Authenticated users can only read their own audit rows.
-- (Adjust if you want staff to read all, or disable RLS entirely.)

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_own_read ON audit_logs
    FOR SELECT
    TO authenticated
    USING (changed_by = auth.uid());

CREATE POLICY audit_logs_service_insert ON audit_logs
    FOR INSERT
    TO service_role
    WITH CHECK (true);

-- 6. Grants ---------------------------------------------------------------

GRANT SELECT ON audit_logs TO authenticated;
GRANT INSERT ON audit_logs TO service_role;

-- 7. Application context helpers ------------------------------------------
-- The FastAPI app calls these before mutating data so the trigger can read
-- changed_by / batch_id / ip_address / user_agent via current_setting().
-- These are session-level (not LOCAL) because the Supabase client autocommit
-- each statement; the values are overwritten at the start of every request.

CREATE OR REPLACE FUNCTION public.set_audit_context(
    p_current_user_id UUID,
    p_request_id UUID,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('app.current_user_id', p_current_user_id::text, false);
    PERFORM set_config('app.request_id', p_request_id::text, false);
    IF p_ip_address IS NOT NULL THEN
        PERFORM set_config('app.ip_address', p_ip_address, false);
    END IF;
    IF p_user_agent IS NOT NULL THEN
        PERFORM set_config('app.user_agent', p_user_agent, false);
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.reset_audit_context()
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('app.current_user_id', '', false);
    PERFORM set_config('app.request_id', '', false);
    PERFORM set_config('app.ip_address', '', false);
    PERFORM set_config('app.user_agent', '', false);
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.set_audit_context(UUID, UUID, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_audit_context() TO authenticated, service_role;
