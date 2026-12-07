import json
import logging
import time
from typing import List
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status, Form, File, UploadFile
from supabase import Client

from app.config.security import get_current_user, require_staff
from app.database.database_client import get_supabase_for_user
from app.services.auth.user import get_supabase_admin
from app.schemas.patient import CreatePatientRequest, UpdatePatientProfileRequest, RegistrationReviewRequest
from app.schemas.user import CurrentUser
from app.services.email import send_email as send_email_service
from app.schemas.query import FilterPatient, FilterMedical, FilterDental
from app.schemas.response_dto.responses import DataResponse, SuccessResponse
from app.services.access import enforce_patient_scope, get_patient_scope, get_patient_scope_any_status, require_module
from app.services.audit import log_audit, resolve_actor_id
from app.services.patient import get_all_patients, get_patient_by_id, get_all_patient_profiles, \
    get_patient_summary_record, get_patient_medical_dental_summary, \
    get_patient_medical_history, get_patient_family_history
from app.services.medical import get_patient_medical_tab as get_patient_medical_tab_service
from app.services.medical import get_medical_record_by_id as get_medical_record_by_id_service
from app.services.dental import get_patient_dental_tab as get_patient_dental_tab_service
from app.services.dental import get_dental_record_by_id as get_dental_record_by_id_service
from app.services.patient import create_patient as create_patient_service
from app.services.patient import default_password
from app.services.patient import delete_patient as delete_patient_service
from app.services.patient import update_patient_profile as update_patient_profile_service
from app.dependencies.audit import get_audit_batch_id, get_audit_batch_id_public

logger = logging.getLogger(__name__)

protected_patient_router = APIRouter(
    prefix="/patients",
    tags=["Patients"],
    dependencies=[Depends(require_module("patient"))]
)


@protected_patient_router.get("/", dependencies=[Depends(require_staff)])
def get_patients(
        page: int = 1,
        page_size: int = 10,
        supabase: Client = Depends(get_supabase_for_user),
):
    return get_all_patients(supabase, page=page, page_size=page_size)


@protected_patient_router.post("/", dependencies=[Depends(require_staff)], response_model=SuccessResponse)
def create_patient(
    request: CreatePatientRequest,
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    result = create_patient_service(request, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="PATIENT",
        record_id=request.patient_id,
        action_type="INSERT",
        old_data=None,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@protected_patient_router.get("/registration-status", response_model=DataResponse)
def get_registration_status(
    scope: str | None = Depends(get_patient_scope_any_status),
    supabase: Client = Depends(get_supabase_for_user),
):
    if scope is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient account required")
    row = supabase.table("PATIENT").select("registration_status, rejection_reason").eq("patient_id", scope).single().execute()
    return DataResponse(data=row.data)


@protected_patient_router.get("/profiles/", dependencies=[Depends(require_staff)], response_model=DataResponse)
def get_all_profiles(filters: FilterPatient = Depends(), supabase: Client = Depends(get_supabase_for_user)):
    return get_all_patient_profiles(supabase, filters)


@protected_patient_router.get("/record/medical-tab/", response_model=DataResponse)
def get_patient_medical_tab(
        filters: FilterMedical = Depends(),
        scope: str | None = Depends(get_patient_scope),
        supabase: Client = Depends(get_supabase_for_user),
):
    # The patient ID is derived solely from the JWT; no search param.
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_patient_medical_tab_service(scope, filters, supabase)


@protected_patient_router.get("/record/medical/{medical_visit_id}", response_model=DataResponse)
def get_patient_medical_record(
        medical_visit_id: int,
        scope: str | None = Depends(get_patient_scope),
        supabase: Client = Depends(get_supabase_for_user),
):
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_medical_record_by_id_service(scope, medical_visit_id, supabase)


@protected_patient_router.get("/record/dental-tab/", response_model=DataResponse)
def get_patient_dental_tab(
        filters: FilterDental = Depends(),
        scope: str | None = Depends(get_patient_scope),
        supabase: Client = Depends(get_supabase_for_user),
):
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_patient_dental_tab_service(scope, filters, supabase)


@protected_patient_router.get("/record/dental/{dental_visit_id}", response_model=DataResponse)
def get_patient_dental_record(
        dental_visit_id: int,
        scope: str | None = Depends(get_patient_scope),
        supabase: Client = Depends(get_supabase_for_user),
):
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_dental_record_by_id_service(scope, dental_visit_id, supabase)


@protected_patient_router.get("/{patient_id}/", response_model=DataResponse)
def get_patient(patient_id: str, scope: str | None = Depends(get_patient_scope),
                supabase: Client = Depends(get_supabase_for_user)):
    enforce_patient_scope(scope, patient_id)
    return get_patient_by_id(patient_id, supabase)


@protected_patient_router.get("/profiles/me/", response_model=DataResponse)
def get_my_profile(
        scope: str | None = Depends(get_patient_scope),
        supabase: Client = Depends(get_supabase_for_user),
):
    """Current patient's profile summary, patient_id derived from JWT.

    Staff get None scope → 403. Patient roles resolve their own
    patient_id via PATIENT.id == auth.uid().
    """
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_patient_summary_record(supabase, scope)


@protected_patient_router.get("/summary/medical-dental/", response_model=DataResponse)
def get_patient_medical_dental_summary_endpoint(
        scope: str | None = Depends(get_patient_scope),
        supabase: Client = Depends(get_supabase_for_user),
):
    """Current patient's combined medical + dental visit history,
    patient_id derived from JWT."""
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_patient_medical_dental_summary(supabase, scope)


@protected_patient_router.get("/record/medical-history/", response_model=DataResponse)
def get_patient_medical_history_endpoint(
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
):
    """Current patient's medical history, patient_id derived from JWT."""
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_patient_medical_history(scope, supabase)


@protected_patient_router.get("/record/family-history/", response_model=DataResponse)
def get_patient_family_history_endpoint(
    scope: str | None = Depends(get_patient_scope),
    supabase: Client = Depends(get_supabase_for_user),
):
    """Current patient's family history, patient_id derived from JWT."""
    if scope is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account required",
        )
    return get_patient_family_history(scope, supabase)


@protected_patient_router.get("/profiles/{patient_id}/", response_model=DataResponse)
def profile_summary(patient_id: str, scope: str | None = Depends(get_patient_scope),
                    supabase: Client = Depends(get_supabase_for_user)):
    enforce_patient_scope(scope, patient_id)
    return get_patient_summary_record(supabase, patient_id)


@protected_patient_router.delete("/{patient_id}/", dependencies=[Depends(require_staff)],
                                 response_model=SuccessResponse)
def delete_patient(
    patient_id: str,
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("PATIENT").select("*").eq("patient_id", patient_id).single().execute()
    result = delete_patient_service(patient_id, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="PATIENT",
        record_id=patient_id,
        action_type="DELETE",
        old_data=old.data,
        new_data=None,
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result


@protected_patient_router.patch("/{patient_id}/", dependencies=[Depends(require_staff)], response_model=DataResponse)
def update_patient_profile(
        patient_id: str,
        request: UpdatePatientProfileRequest,
        supabase: Client = Depends(get_supabase_for_user),
        current_user: CurrentUser = Depends(get_current_user),
        batch_id: str = Depends(get_audit_batch_id),
):
    old = supabase.table("PATIENT").select("*").eq("patient_id", patient_id).single().execute()
    result = update_patient_profile_service(patient_id, request, supabase)
    actor_id = resolve_actor_id(supabase, current_user)
    log_audit(
        supabase=supabase,
        table_name="PATIENT",
        record_id=patient_id,
        action_type="UPDATE",
        old_data=old.data,
        new_data=result.get("data"),
        changed_by=actor_id,
        batch_id=batch_id,
    )
    return result
# Public self-registration router (no auth required)
public_patient_router = APIRouter(
    prefix="/patients",
    tags=["Patients"],
)


@public_patient_router.post("/pre_register", response_model=SuccessResponse)
async def register_patient(
    data: str = Form(...),
    application_form: UploadFile | None = File(None),
    result_attachments: List[UploadFile] | None = File(None),
    batch_id: str = Depends(get_audit_batch_id_public),
):
    from app.services.auth.user import get_supabase_admin
    from app.services.patient import create_patient as create_patient_service
    import json

    try:
        payload = json.loads(data)
    except json.JSONDecodeError:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid data JSON")

    payload["registration_status"] = "pending"
    payload["created_by"] = None

    # Build full name from split fields if not provided
    if not payload.get("name"):
        first = payload.get("first_name") or ""
        middle = payload.get("middle_name") or ""
        last = payload.get("last_name") or ""
        name = f"{last}, {first}, {middle}".strip().strip(",")
        payload["name"] = name or last or first

    # Default classification if missing
    payload.setdefault("classification", "student")

    # Map frontend field name 'year' to schema field 'school_year'
    if payload.get("school_year") is None and payload.get("year") is not None:
        payload["school_year"] = payload.pop("year")

    # Flatten nested medical_history dict into top-level payload fields
    medical_history = payload.pop("medical_history", None)
    if isinstance(medical_history, dict):
        for key, value in medical_history.items():
            payload.setdefault(key, value)

    try:
        request = CreatePatientRequest(**payload)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    # Read file contents
    app_form_content = None
    app_form_filename = None
    if application_form:
        app_form_content = await application_form.read()
        app_form_filename = application_form.filename or "application_form"
        await application_form.close()

    result_attachment_payloads = None
    if result_attachments:
        result_attachment_payloads = []
        for fa in result_attachments:
            content = await fa.read()
            result_attachment_payloads.append((content, fa.filename or "attachment"))
            await fa.close()

    admin = get_supabase_admin()
    result = create_patient_service(
        request,
        admin,
        application_form_content=app_form_content,
        application_form_filename=app_form_filename,
        result_attachments=result_attachment_payloads,
    )
    log_audit(
        supabase=admin,
        table_name="PATIENT",
        record_id=request.patient_id,
        action_type="INSERT",
        old_data=None,
        new_data=result.get("data"),
        changed_by=None,
        batch_id=batch_id,
    )
    return result


@protected_patient_router.get("/registrations", dependencies=[Depends(require_staff)], response_model=DataResponse)
def list_registrations(
    status_filter: str = "pending",
    supabase: Client = Depends(get_supabase_for_user),
):
    admin = get_supabase_admin()
    try:
        res = (
            admin.table("PATIENT")
            .select(
                "*, PATIENT_PROFILE(*), MEDICAL_HISTORY(*), FAMILY_MEDICAL_HISTORY(*), RESULTS(*), VITAL_SIGNS(*)"
            )
            .order("created_at", desc=True)
            .eq("registration_status", status_filter)
            .execute()
        )
        return DataResponse(data=res.data)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))


def _approved_password(patient_id: str, supabase: Client) -> str | None:
    """The default password set at pre-registration, for the approval email.

    None when the surname cannot be read, so the email falls back to
    asking the patient to contact the clinic.
    """
    try:
        profile = (
            supabase.table("PATIENT_PROFILE")
            .select("last_name")
            .eq("patient_id", patient_id)
            .limit(1)
            .execute()
        )
        last_name = (profile.data or [{}])[0].get("last_name")
    except Exception as e:
        logger.warning("Could not read the surname for %s: %s", patient_id, e)
        return None

    return default_password(patient_id, last_name) if last_name else None


def _notify_registration_review(
    patient: dict,
    status_value: str,
    rejection_reason: str | None,
    password: str | None = None,
) -> None:
    """Email the applicant the review outcome. Best-effort: a failed send
    is logged and never undoes the status change that already committed."""
    email = (patient.get("email") or "").strip()
    patient_id = patient.get("patient_id") or ""

    if not email:
        logger.warning(
            "Registration %s has no email on file; no notification sent", patient_id
        )
        return

    if status_value == "approved":
        subject = "Your VISTRA registration was approved"
        sign_in = (
            "Sign in to the VISTRA patient portal with:\n"
            f"ID number: {patient_id}\n"
            f"Password: {password}"
            if password
            else "Sign in to the VISTRA patient portal with your ID number. If you "
            "do not know your password, contact the clinic front desk."
        )
        body = (
            f"Good day,\n\n"
            f"Your registration for patient ID {patient_id} has been approved.\n\n"
            f"{sign_in}"
        )
    else:
        subject = "Your VISTRA registration was not approved"
        reason = (rejection_reason or "").strip() or "No reason was given."
        body = (
            f"Good day,\n\n"
            f"Your registration for patient ID {patient_id} was not approved.\n\n"
            f"Reason: {reason}\n\n"
            "If you think this is a mistake, contact the clinic so they can review "
            "your application again."
        )

    try:
        send_email_service(to=email, subject=subject, body=body)
    except Exception as e:
        logger.warning("Registration email to %s failed: %s", email, e)


@protected_patient_router.patch("/{patient_id}/registration", dependencies=[Depends(require_staff)], response_model=SuccessResponse)
def review_registration(
    patient_id: str,
    body: RegistrationReviewRequest,
    background_tasks: BackgroundTasks,
    supabase: Client = Depends(get_supabase_for_user),
    current_user: CurrentUser = Depends(get_current_user),
    batch_id: str = Depends(get_audit_batch_id),
):
    from datetime import datetime, timezone

    admin = get_supabase_admin()
    if body.status not in ("approved", "rejected"):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="status must be approved or rejected")

    update_data = {
        "registration_status": body.status,
    }
    if body.status == "approved":
        update_data["approved_at"] = datetime.now(timezone.utc).isoformat()
    else:
        update_data["rejection_reason"] = body.rejection_reason

    old = supabase.table("PATIENT").select("*").eq("patient_id", patient_id).single().execute()
    try:
        admin.table("PATIENT").update(update_data).eq("patient_id", patient_id).execute()
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    log_audit(
        supabase=admin,
        table_name="PATIENT",
        record_id=patient_id,
        action_type="UPDATE",
        old_data=old.data,
        new_data=update_data,
        changed_by=resolve_actor_id(supabase, current_user),
        batch_id=batch_id,
    )

    # Only a real status change is worth an email; repeating the same review is not.
    if old.data and old.data.get("registration_status") != body.status:
        password = (
            _approved_password(patient_id, supabase)
            if body.status == "approved"
            else None
        )

        # Queued, not awaited: SMTP must not hold up the staff member's review.
        background_tasks.add_task(
            _notify_registration_review,
            old.data,
            body.status,
            body.rejection_reason,
            password,
        )

    return SuccessResponse(success=True, message=f"Registration {body.status}")

# In-memory cooldown for email confirmation (per email, 60s)
_email_cooldowns: dict[str, float] = {}


@public_patient_router.post("/confirm-email", response_model=SuccessResponse)
def confirm_email(email: str = Form(...)):
    now = time.time()
    last = _email_cooldowns.get(email)
    if last and now - last < 60:
        remaining = int(60 - (now - last))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {remaining}s before requesting another confirmation email.",
        )

    try:
        send_email_service(
            to=email,
            subject="Confirm your VISTRA account email",
            body="Please confirm your email address to complete your pre-registration.",
        )
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    _email_cooldowns[email] = now
    return SuccessResponse(success=True, message="Confirmation email sent")