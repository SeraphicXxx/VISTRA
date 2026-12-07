from typing import Any

from fastapi import Depends, HTTPException, status
from supabase import Client

from app.config.security import get_current_user, require_user_email
from app.database.database_client import get_supabase_for_user
from app.repositories.patient_repositories import PatientRepository
from app.repositories.staff_repositories import StaffRepository
from app.schemas.user import CurrentUser, PATIENT_ROLES, STAFF_ROLE
from app.utils.email_utils import staff_id_format


# Domain router -> STAFF_PERMISSIONS column. Overview has no column:
# it is implicit base access for any authenticated staff.
MODULE_COLUMNS = {
    "medical": "medical_module",
    "dental": "dental_module",
    "appointment": "appointment_module",
    "patient": "patient_module",
    "staff": "staff_module",
}


def require_module(module: str):
    """Dependency factory enforcing STAFF_PERMISSIONS module flags.

    Patient-type roles pass through untouched: their per-endpoint
    scoped rules (ownership) apply downstream. Staff must hold the
    flag; missing permissions row (legacy) or False reads as denial.
    No super-admin bypass: all-flags rows express full access.
    Costs one STAFF_PERMISSIONS read per staff request.
    """
    column = MODULE_COLUMNS[module]

    def check_module(
        current_user: CurrentUser = Depends(get_current_user),
        supabase: Client = Depends(get_supabase_for_user),
    ) -> CurrentUser:
        if current_user.role in PATIENT_ROLES:
            return current_user

        if current_user.role != STAFF_ROLE:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this resource",
            )

        staff_id = staff_id_format(require_user_email(current_user))
        perms = StaffRepository(supabase).get_permissions(staff_id)

        if not perms or not perms.get(column):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Staff access requires the {column} permission",
            )

        return current_user

    return check_module


def _patient_row(
    current_user: CurrentUser,
    supabase: Client,
) -> dict[str, Any] | None:
    """PATIENT row for a patient-type caller, or None for staff.

    Staff skip the DB lookup entirely. Patient-type roles resolve
    their row via PATIENT.id == auth uid. Anything else (missing/
    legacy role, orphaned auth user) is 403. Reads through the caller's
    own RLS-scoped client: no admin key.
    """
    if current_user.role == STAFF_ROLE:
        return None

    if current_user.role not in PATIENT_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions for this resource",
        )

    row = PatientRepository(supabase).get_by_auth_id(current_user.id)

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No patient record linked to this account",
        )

    return row


def get_patient_scope(
    current_user: CurrentUser = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_for_user),
) -> str | None:
    """Patient_id the caller may access, or None for staff (unscoped).

    Only approved patients get a scope: a pending or rejected account can
    sign in, but every patient endpoint rejects it until an admin approves
    the registration. The status endpoint uses
    get_patient_scope_any_status so the waiting patient can read why.
    """
    row = _patient_row(current_user, supabase)

    if row is None:
        return None

    if row.get("registration_status") != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account not approved",
        )

    return row["patient_id"]


def get_patient_scope_any_status(
    current_user: CurrentUser = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_for_user),
) -> str | None:
    """Patient_id for the caller whatever their registration status.

    Reserved for /patients/registration-status: a pending or rejected
    patient must still be able to read the state of their application.
    """
    row = _patient_row(current_user, supabase)

    return None if row is None else row["patient_id"]


def require_patient_scope():
    """Dependency that requires a patient scope. Staff get None scope,
    so this dependency ensures the caller is a patient-type user with
    a resolved patient_id.
    """
    def check_scope(scope: str | None = Depends(get_patient_scope)) -> str:
        if scope is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patient account required",
            )
        return scope
    return check_scope


def enforce_patient_scope(scope: str | None, patient_id: str) -> None:
    """Reject cross-patient access. Staff scope (None) always passes."""
    if scope is not None and patient_id != scope:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Insufficient permissions for this resource {patient_id}",
        )
