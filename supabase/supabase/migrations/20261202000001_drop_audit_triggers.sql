-- Drop the unreliable row-level triggers from the previous audit migration.
-- Session-level GUCs (app.current_user_id, app.request_id) do not survive
-- PostgREST's per-request connection pooling, so the triggers could not
-- reliably capture changed_by / batch_id. Audit logging is now done at the
-- application layer in backend/app/services/audit.py.
--
-- The audit_logs table is kept; triggers are removed.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_patient') THEN
        DROP TRIGGER trg_audit_patient ON "PATIENT";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_staff') THEN
        DROP TRIGGER trg_audit_staff ON "STAFF";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_appointment') THEN
        DROP TRIGGER trg_audit_appointment ON "APPOINTMENT";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_dental_visit') THEN
        DROP TRIGGER trg_audit_dental_visit ON "DENTAL_VISIT";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_patient_profile') THEN
        DROP TRIGGER trg_audit_patient_profile ON "PATIENT_PROFILE";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_medical_visit') THEN
        DROP TRIGGER trg_audit_medical_visit ON "MEDICAL_VISIT";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_patient_attachments') THEN
        DROP TRIGGER trg_audit_patient_attachments ON "PATIENT_ATTACHMENTS";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_staff_permissions') THEN
        DROP TRIGGER trg_audit_staff_permissions ON "STAFF_PERMISSIONS";
    END IF;

    DROP FUNCTION IF EXISTS public.trg_audit_log();
END $$;
