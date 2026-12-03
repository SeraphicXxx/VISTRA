from fastapi import APIRouter, Depends
from supabase import Client

from app.config.security import get_current_user, require_staff
from app.schemas.response_dto.responses import DataResponse, SuccessResponse
from app.schemas.staff import CreateStaffRequest, UpdateStaffAccessRequest
from app.schemas.user import CurrentUser
from app.services.access import require_module
from app.services.audit import log_audit, resolve_actor_id
from app.services.staff import get_all_staff
from app.services.staff import get_staff_by_id
from app.services.staff import create_staff as create_staff_service
from app.services.staff import delete_staff as delete_staff_service
from app.services.staff import update_staff_access as update_staff_access_service
from app.database.database_client import get_supabase_for_user
from app.dependencies.audit import get_audit_batch_id

protected_staff_router = APIRouter(
    prefix="/staff",
    tags=["Staff"],
    dependencies=[Depends(require_staff)]
)

@protected_staff_router.get("/", dependencies=[Depends(require_module("staff"))], response_model=DataResponse)
def list_staff(supabase: Client = Depends(get_supabase_for_user)):
    return get_all_staff(supabase)

@protected_staff_router.post("/", dependencies=[Depends(require_module("staff"))], response_model=SuccessResponse)
def create_staff(
    request: CreateStaffRequest,
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    result = create_staff_service(request, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="STAFF",
        record_id=request.staff_id,
        action_type="INSERT",
        old_data=None,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result

@protected_staff_router.get("/{staff_id}/", response_model=DataResponse)
def get_staff(staff_id: str, supabase: Client = Depends(get_supabase_for_user)):
    return get_staff_by_id(staff_id, supabase)

@protected_staff_router.delete("/{staff_id}/", dependencies=[Depends(require_module("staff"))], response_model=SuccessResponse)
def delete_staff(
    staff_id: str,
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("STAFF").select("*").eq("staff_id", staff_id).single().execute()
    result = delete_staff_service(staff_id, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="STAFF",
        record_id=staff_id,
        action_type="DELETE",
        old_data=old.data,
        new_data=None,
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result

@protected_staff_router.patch("/{staff_id}/access", dependencies=[Depends(require_module("staff"))], response_model=DataResponse)
def update_staff_access(
    staff_id: str,
    request: UpdateStaffAccessRequest,
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("STAFF_PERMISSIONS").select("*").eq("staff_id", staff_id).single().execute()
    result = update_staff_access_service(staff_id, request, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="STAFF_PERMISSIONS",
        record_id=staff_id,
        action_type="UPDATE",
        old_data=old.data,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result
