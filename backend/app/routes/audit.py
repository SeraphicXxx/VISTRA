"""Audit log routes.

All endpoints are read-only and protected. RLS on ``audit_logs`` ensures
authenticated users only see rows where ``changed_by = auth.uid()`` unless
the request is made with the service-role key.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from supabase import Client

from app.config.security import get_current_user, require_staff
from app.database.database_client import get_supabase_for_user
from app.schemas.user import CurrentUser
from app.services.audit import (
    get_audit_history_for_record,
    get_audit_logs_by_batch,
    list_audit_logs,
)

audit_router = APIRouter(
    prefix="/audit",
    tags=["Audit"],
    dependencies=[Depends(get_current_user)],
)


@audit_router.get("/logs")
def get_audit_logs(
    table_name: Optional[str] = Query(None, description="Source table (e.g. PATIENT)"),
    record_id: Optional[str] = Query(None, description="Primary key of the modified row"),
    changed_by: Optional[str] = Query(None, description="Actor user id"),
    batch_id: Optional[str] = Query(None, description="Request correlation id"),
    action_type: Optional[str] = Query(
        None, description="INSERT, UPDATE, or DELETE"
    ),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List audit log rows.

    RLS restricts results to the caller's own rows (``changed_by = auth.uid()``).
    Staff reads are limited to their own activity unless a service-role client
    is used.
    """
    return list_audit_logs(
        supabase=supabase,
        table_name=table_name,
        record_id=record_id,
        changed_by=changed_by,
        batch_id=batch_id,
        action_type=action_type,
        limit=limit,
        offset=offset,
    )


@audit_router.get("/logs/record/{table_name}/{record_id}")
def get_record_history(
    table_name: str,
    record_id: str,
    limit: int = Query(50, ge=1, le=200),
    supabase: Client = Depends(get_supabase_for_user),
):
    """Full change history for a single record, newest first."""
    return get_audit_history_for_record(
        supabase=supabase,
        table_name=table_name,
        record_id=record_id,
        limit=limit,
    )


@audit_router.get("/logs/batch/{batch_id}")
def get_batch_logs(
    batch_id: str,
    limit: int = Query(50, ge=1, le=200),
    supabase: Client = Depends(get_supabase_for_user),
):
    """All mutations from a single request, newest first."""
    return get_audit_logs_by_batch(
        supabase=supabase,
        batch_id=batch_id,
        limit=limit,
    )
