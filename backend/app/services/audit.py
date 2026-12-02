"""Read-only audit log service + app-level audit writer."""

from typing import Any, Dict, List, Optional

from supabase import Client

from app.schemas.user import CurrentUser
from app.utils.service_helpers import ok


def resolve_actor_id(
    supabase: Client,
    current_user: CurrentUser,
) -> str:
    """Resolve the current user to a human-readable business identifier.

    Staff  -> STAFF.staff_id  (e.g. "STF-001")
    Patient -> PATIENT.patient_id (e.g. "19630555-F")
    Falls back to current_user.id (auth UUID) if lookup fails.
    """
    role = (current_user.role or "").lower()
    user_id = str(current_user.id)

    try:
        if role == "staff":
            res = (
                supabase.table("STAFF")
                .select("staff_id")
                .eq("id", user_id)
                .single()
                .execute()
            )
            if res.data and res.data.get("staff_id"):
                return str(res.data["staff_id"])
        elif role in ("student", "professor", "faculty"):
            res = (
                supabase.table("PATIENT")
                .select("patient_id")
                .eq("id", user_id)
                .single()
                .execute()
            )
            if res.data and res.data.get("patient_id"):
                return str(res.data["patient_id"])
    except Exception:
        pass

    return user_id


def _extract_record_id(data: Any, fallback: Optional[str] = None) -> Optional[str]:
    """Best-effort extraction of a record id from service response data.

    Tries common PK/id keys in order: id, patient_id, staff_id,
    dental_record_id, medical_visit_id, appointment_id, vital_signs_id.
    """
    if isinstance(data, dict):
        for key in (
            "id", "patient_id", "staff_id", "dental_record_id",
            "medical_visit_id", "appointment_id", "vital_signs_id",
        ):
            if key in data and data[key] is not None:
                return str(data[key])
    return fallback


def log_audit(
    supabase: Client,
    table_name: str,
    record_id: str,
    action_type: str,
    old_data: Optional[Dict[str, Any]] = None,
    new_data: Optional[Dict[str, Any]] = None,
    changed_by: Optional[str] = None,
    batch_id: Optional[str] = None,
) -> None:
    """Insert a single audit_log row after a mutation.

    This is the application-layer replacement for DB triggers, which cannot
    reliably read session-level GUCs through PostgREST's connection pooling.

    Call this from the endpoint handler after the DML succeeds.
    """
    supabase.table("audit_logs").insert({
        "table_name": table_name.upper(),
        "record_id": record_id,
        "action_type": action_type.upper(),
        "old_data": old_data,
        "new_data": new_data,
        "changed_by": changed_by,
        "batch_id": batch_id,
    }).execute()


def list_audit_logs(
    supabase: Client,
    table_name: Optional[str] = None,
    record_id: Optional[str] = None,
    changed_by: Optional[str] = None,
    batch_id: Optional[str] = None,
    action_type: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    """Return audit log rows, newest first."""
    query = supabase.table("audit_logs").select("*")

    if table_name:
        query = query.eq("table_name", table_name.upper())
    if record_id:
        query = query.eq("record_id", record_id)
    if changed_by:
        query = query.eq("changed_by", changed_by)
    if batch_id:
        query = query.eq("batch_id", batch_id)
    if action_type:
        query = query.eq("action_type", action_type.upper())

    query = query.order("created_at", desc=True).range(offset, offset + limit - 1)

    response = query.execute()
    return ok(data=response.data or [], count=len(response.data or []))


def get_audit_history_for_record(
    supabase: Client,
    table_name: str,
    record_id: str,
    limit: int = 50,
) -> Dict[str, Any]:
    """Convenience: full change history for a single record, newest first."""
    return list_audit_logs(
        supabase=supabase,
        table_name=table_name,
        record_id=record_id,
        limit=limit,
    )


def get_audit_logs_by_batch(
    supabase: Client,
    batch_id: str,
    limit: int = 50,
) -> Dict[str, Any]:
    """Convenience: all mutations from a single request, newest first."""
    return list_audit_logs(
        supabase=supabase,
        batch_id=batch_id,
        limit=limit,
    )
