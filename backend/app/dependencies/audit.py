"""Audit context dependency.

Generates a per-request ``batch_id`` (UUID) that correlates all audit log
entries produced by a single HTTP request. The batch_id is stored on
``request.state`` so the endpoint can pass it to the audit service after
mutating data.

Usage::

    @router.patch("/patients/{patient_id}")
    def update_patient(
        patient_id: str,
        batch_id: str = Depends(get_audit_batch_id),
        request: Request = ...,  # injected by FastAPI automatically
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
    ):
        old = supabase.table("PATIENT").select("*").eq("id", patient_id).single().execute()
        result = update_patient_service(patient_id, request, supabase)
        log_audit(
            supabase=supabase,
            table_name="PATIENT",
            record_id=patient_id,
            action_type="UPDATE",
            old_data=old.data,
            new_data=result.data,
            changed_by=str(current_user.id),
            batch_id=batch_id,
        )
        return result
"""

import uuid
from typing import Generator

from fastapi import Depends, Request
from supabase import Client

from app.config.security import get_current_user
from app.database.database_client import get_supabase_for_user
from app.schemas.user import CurrentUser


def get_audit_batch_id(
    request: Request,
    current_user: CurrentUser = Depends(get_current_user),
) -> Generator[str, None, None]:
    """Yields a per-request ``batch_id`` (UUID string).

    Stores the batch_id and the actor's user id on ``request.state`` so the
    endpoint handler can access them after the mutation:
        request.state.audit_batch_id
        request.state.audit_changed_by
    """
    batch_id = str(uuid.uuid4())
    request.state.audit_batch_id = batch_id
    request.state.audit_changed_by = str(current_user.id)

    try:
        yield batch_id
    finally:
        # Clean up request state (not strictly necessary per-request, but tidy).
        request.state.audit_batch_id = None
        request.state.audit_changed_by = None


def get_audit_batch_id_public(
    request: Request,
) -> Generator[str, None, None]:
    """Yields a per-request ``batch_id`` for public (unauthenticated) endpoints.

    ``changed_by`` will be None (stored as NULL in audit_logs).
    """
    batch_id = str(uuid.uuid4())
    request.state.audit_batch_id = batch_id
    request.state.audit_changed_by = None

    try:
        yield batch_id
    finally:
        request.state.audit_batch_id = None
        request.state.audit_changed_by = None
