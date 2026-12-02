from fastapi import APIRouter, Depends
from supabase import Client

from app.config.security import get_current_user, require_staff
from app.schemas.response_dto.responses import DataResponse, SuccessResponse
from app.schemas.user import CurrentUser
from app.services.access import require_module
from app.database.database_client import get_supabase_for_user
from app.services.audit import log_audit, resolve_actor_id
from app.services.dental import (
    get_all_dental_visits,
    get_dental_record_by_id,
)
from app.services.dental import create_dental_record as create_dental_record_service
from app.services.dental import delete_dental_visit as delete_dental_visit_service
from app.services.dental import update_dental_visit as update_dental_visit_service
from app.schemas.dental import DentalVisitCreateRequest, DentalVisitUpdateRequest
from app.schemas.query import FilterDental
from app.dependencies.audit import get_audit_batch_id

protected_dental_router = APIRouter(
    prefix="/dental",
    tags=["Dental"],
    dependencies=[Depends(require_staff), Depends(require_module("dental"))]
)


@protected_dental_router.post("/")
def create_dental_record(
        request: DentalVisitCreateRequest,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    result = create_dental_record_service(request, supabase, current_user)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="DENTAL_VISIT",
        record_id=request.patient_id,
        action_type="INSERT",
        old_data=None,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@protected_dental_router.get("/", response_model=DataResponse)
def get_dental_visits(
        filters: FilterDental = Depends(),
        supabase: Client = Depends(get_supabase_for_user)
):
    return get_all_dental_visits(filters, supabase)


@protected_dental_router.get("/{patient_id}/{dental_visit_id}", response_model=DataResponse)
def get_dental_record(
        patient_id: str,
        dental_visit_id: int,
        supabase: Client = Depends(get_supabase_for_user)
):
    return get_dental_record_by_id(patient_id, dental_visit_id, supabase)


@protected_dental_router.delete("/{dental_visit_id}/", response_model=SuccessResponse)
def delete_dental_visit(
        dental_visit_id: int,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("DENTAL_VISIT").select("*").eq("id", dental_visit_id).single().execute()
    result = delete_dental_visit_service(dental_visit_id, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="DENTAL_VISIT",
        record_id=str(dental_visit_id),
        action_type="DELETE",
        old_data=old.data,
        new_data=None,
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@protected_dental_router.patch("/{patient_id}/{dental_visit_id}/", response_model=DataResponse)
def update_dental_visit(
        patient_id: str,
        dental_visit_id: int,
        request: DentalVisitUpdateRequest,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("DENTAL_VISIT").select("*").eq("id", dental_visit_id).single().execute()
    result = update_dental_visit_service(
        patient_id, dental_visit_id, request, supabase,
    )
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="DENTAL_VISIT",
        record_id=str(dental_visit_id),
        action_type="UPDATE",
        old_data=old.data,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result
