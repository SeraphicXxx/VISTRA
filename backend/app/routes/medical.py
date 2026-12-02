from fastapi import APIRouter, Depends
from supabase import Client

from app.config.security import get_current_user, require_staff
from app.schemas.response_dto.responses import DataResponse, SuccessResponse
from app.schemas.user import CurrentUser
from app.services.access import require_module
from app.database.database_client import get_supabase_for_user
from app.services.audit import log_audit, resolve_actor_id
from app.schemas.medical import MedicalVisitCreateRequest, MedicalVisitUpdateRequest
from app.schemas.query import FilterMedical
from app.services.medical import (
    get_all_medical_visits,
    get_medical_record_by_id,
)
from app.services.medical import create_medical_record as create_medical_record_service
from app.services.medical import delete_medical_visit as delete_medical_visit_service
from app.services.medical import update_medical_visit as update_medical_visit_service
from app.dependencies.audit import get_audit_batch_id

protected_medical_router = APIRouter(
    prefix="/medical",
    tags=["Medical"],
    dependencies=[Depends(require_staff), Depends(require_module("medical"))]
)


@protected_medical_router.post("/")
def create_medical_record(
        request: MedicalVisitCreateRequest,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    result = create_medical_record_service(request, supabase, current_user)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="MEDICAL_VISIT",
        record_id=request.patient_id,
        action_type="INSERT",
        old_data=None,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@protected_medical_router.get("/", response_model=DataResponse)
def get_medical_visits(
        filters: FilterMedical = Depends(),
        supabase: Client = Depends(get_supabase_for_user)
):
    return get_all_medical_visits(filters, supabase)


@protected_medical_router.get("/{patient_id}/{medical_visit_id}", response_model=DataResponse)
def get_medical_record(
        patient_id: str,
        medical_visit_id: int,
        supabase: Client = Depends(get_supabase_for_user)
):
    return get_medical_record_by_id(patient_id, medical_visit_id, supabase)


@protected_medical_router.delete("/{medical_visit_id}/", response_model=SuccessResponse)
def delete_medical_visit(
        medical_visit_id: int,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("MEDICAL_VISIT").select("*").eq("id", medical_visit_id).single().execute()
    result = delete_medical_visit_service(medical_visit_id, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="MEDICAL_VISIT",
        record_id=str(medical_visit_id),
        action_type="DELETE",
        old_data=old.data,
        new_data=None,
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@protected_medical_router.patch("/{patient_id}/{medical_visit_id}/", response_model=DataResponse)
def update_medical_visit(
        patient_id: str,
        medical_visit_id: int,
        request: MedicalVisitUpdateRequest,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("MEDICAL_VISIT").select("*").eq("id", medical_visit_id).single().execute()
    result = update_medical_visit_service(
        patient_id, medical_visit_id, request, supabase,
    )
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="MEDICAL_VISIT",
        record_id=str(medical_visit_id),
        action_type="UPDATE",
        old_data=old.data,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result
