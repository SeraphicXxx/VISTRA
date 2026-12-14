-- Let a patient delete their own attachment rows.
--
-- The endpoint checks ownership before the delete
-- (backend/app/routes/attachments.py: delete_my_attachment), but RLS also
-- needs a DELETE policy: without one a patient token deletes 0 rows and the
-- endpoint answers 404 "Failed to delete attachment metadata". The existing
-- SELECT policy lets PostgREST return the deleted row.

GRANT DELETE ON public."PATIENT_ATTACHMENTS" TO authenticated;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'PATIENT_ATTACHMENTS'
          AND policyname = 'Patients can delete own attachments'
    ) THEN
        CREATE POLICY "Patients can delete own attachments"
            ON public."PATIENT_ATTACHMENTS"
            FOR DELETE
            TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public."PATIENT" p
                WHERE p.patient_id = "PATIENT_ATTACHMENTS".patient_id
                  AND p.id = auth.uid()
            ));
    END IF;
END $$;
