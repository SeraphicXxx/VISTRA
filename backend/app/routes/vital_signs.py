from fastapi import APIRouter, Depends
from supabase import Client

from app.services.vital_signs import (
    create_vital_signs,
    get_patient_vital_signs,
    get_latest_patient_vital_signs,
    update_vital_signs,
    delete_vital_signs,
    get_vital_signs_by_id,
)
from app.database.database_client import get_supabase_for_user
from app.schemas.response_dto.responses import DataResponse, SuccessResponse
from app.schemas.user import CurrentUser
from app.schemas.vital_signs import CreateVitalSignsRequest, UpdateVitalSignsRequest
from app.services.access import enforce_patient_scope, get_patient_scope
from app.services.audit import log_audit, resolve_actor_id
from app.dependencies.audit import get_audit_batch_id
from app.config.security import get_current_user

vital_signs_router = APIRouter(prefix="/vital-signs", tags=["Vital Signs"])


@vital_signs_router.post("/", response_model=DataResponse)
def create_vital_signs_route(
    request: CreateVitalSignsRequest,
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    # Patients can only create records under their own patient ID.
    # Staff may create records for any patient.
    request.patient_id = scope if scope is not None else request.patient_id

    result = create_vital_signs(
        request,
        supabase=supabase,
    )
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="VITAL_SIGNS",
        record_id=request.patient_id,
        action_type="INSERT",
        old_data=None,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@vital_signs_router.get("/patient/{patient_id}", response_model=DataResponse)
def get_patient_vital_signs_route(
    patient_id: str,
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
):
    enforce_patient_scope(scope, patient_id)

    return get_patient_vital_signs(patient_id, supabase)


@vital_signs_router.get("/patient/{patient_id}/latest", response_model=DataResponse)
def get_latest_patient_vital_signs_route(
    patient_id: str,
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
):
    enforce_patient_scope(scope, patient_id)

    return get_latest_patient_vital_signs(patient_id, supabase)


@vital_signs_router.get("/{vital_signs_id}", response_model=DataResponse)
def get_vital_signs_by_id_route(
    vital_signs_id: int,
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
):
    return get_vital_signs_by_id(vital_signs_id, supabase, scope=scope)


@vital_signs_router.patch("/{vital_signs_id}", response_model=DataResponse)
def update_vital_signs_route(
    vital_signs_id: int,
    request: UpdateVitalSignsRequest,
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("VITAL_SIGNS").select("*").eq("id", vital_signs_id).single().execute()
    result = update_vital_signs(
        vital_signs_id=vital_signs_id,
        vital_signs_data=request.model_dump(
            mode="json",
            exclude_unset=True,
        ),
        supabase=supabase,
        scope=scope,
    )
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="VITAL_SIGNS",
        record_id=str(vital_signs_id),
        action_type="UPDATE",
        old_data=old.data,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@vital_signs_router.delete("/{vital_signs_id}", response_model=SuccessResponse)
def delete_vital_signs_route(
    vital_signs_id: int,
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("VITAL_SIGNS").select("*").eq("id", vital_signs_id).single().execute()
    result = delete_vital_signs(vital_signs_id, supabase, scope=scope)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="VITAL_SIGNS",
        record_id=str(vital_signs_id),
        action_type="DELETE",
        old_data=old.data,
        new_data=None,
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result
