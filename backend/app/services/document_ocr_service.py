"""Document OCR service.

This service runs the standalone document_intelligence package. It performs
NO database writes and NO clinical-record updates. OCR results are kept in
an in-memory cache for the review step; the VISTRA backend remains the
owner of any future persistence.
"""

from __future__ import annotations

import logging
import os
import re
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import HTTPException
from supabase import Client  # type: ignore[import-untyped]

from app.schemas.user import CurrentUser
from app.utils.service_helpers import handle_service_errors, ok

# Ensure PaddleOCR runs stably on CPU.
os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")
os.environ.setdefault("PADDLE_PDX_ENABLE_MKLDNN_BYDEFAULT", "False")
os.environ.setdefault("OMP_NUM_THREADS", "1")

from document_intelligence import (  # type: ignore  # noqa: E402
    OCRPipeline,
    apply_review,
)

logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff", ".pdf"}

# In-memory cache for the review workflow (process-local, non-persistent).
_OCR_RESULTS: Dict[str, Any] = {}


def _run_ocr(content: bytes, filename: str):
    if not content:
        raise HTTPException(status_code=400, detail="File cannot be empty")
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds the 10 MB limit")

    suffix = Path(filename or "document").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Unsupported file type for OCR")

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name
        pipeline = OCRPipeline()
        return pipeline.process(tmp_path)
    finally:
        if tmp_path:
            try:
                Path(tmp_path).unlink(missing_ok=True)
            except Exception:
                logger.exception("Failed to remove temporary OCR file")


def _extract_val(ed: Dict[str, Any], key: str):
    """Extract a scalar value from extracted_data, handling dict-wrapped values."""
    v = ed.get(key)
    if isinstance(v, dict):
        return v.get("value")
    return v


def _map_application_form_fields(result) -> Dict[str, Any]:
    """Map OCR pipeline result to frontend DetailKeys for application forms.

    Extracts fields from both `result.extracted_data` (structured) and
    `result.raw_text` (regex fallbacks). Returns a flat dict of discovered
    fields; missing fields are simply omitted.
    """
    extracted: Dict[str, Any] = {}
    text = result.raw_text or ""

    ed = result.extracted_data or {}

    # --- Structured fields from extracted_data ---
    student_no = _extract_val(ed, "student_number")
    if student_no:
        extracted["patient_id"] = str(student_no).strip()

    name = _extract_val(ed, "name")
    if name:
        extracted["name"] = str(name).strip()

    age = _extract_val(ed, "age")
    if age:
        extracted["age"] = str(age).strip()

    sex = _extract_val(ed, "sex")
    if sex:
        extracted["sex"] = str(sex).strip()

    dob = _extract_val(ed, "date_of_birth")
    if dob:
        raw_dob = str(dob).strip()
        try:
            parsed_dob = datetime.strptime(raw_dob, "%B %d, %Y")
            extracted["birthday"] = parsed_dob.strftime("%Y-%m-%d")
        except ValueError:
            extracted["birthday"] = raw_dob

    civil = _extract_val(ed, "civil_status")
    if civil:
        extracted["civil_status"] = str(civil).strip()

    # --- Name parts from the form's "NAME" block ---
    # Layout:
    #   NAME
    #   <LAST NAME>          (may be multi-word)
    #   <FIRST NAME>         (may be multi-word)
    #   <MIDDLE NAME>        (may be multi-word)
    #   AGE
    m = re.search(
        r"NAME\s*\n\s*(.+?)\s*\n\s*(.+?)\s*\n\s*(.+?)\s*\n\s*AGE",
        text,
        re.IGNORECASE | re.DOTALL,
    )
    if m:
        last, first, middle = (g.strip() for g in m.groups())
        if last:
            extracted.setdefault("last_name", last.title())
        if first:
            extracted.setdefault("first_name", first.title())
        if middle:
            extracted.setdefault("middle_name", middle.title())
        extracted["name"] = " ".join(p for p in (first, middle, last) if p).title()

    # --- Address / barangay / mobile from raw text ---
    m = re.search(r"ADDRESS\s*\n\s*(.+)", text, re.IGNORECASE)
    if m and "address" not in extracted:
        extracted["address"] = m.group(1).strip()
    m = re.search(r"BARANGAY\s*NO\.?\s*[:\n]\s*(.+)", text, re.IGNORECASE)
    if m and "barangay" not in extracted:
        extracted["barangay"] = m.group(1).strip()
    m = re.search(r"CELLPHONE NO\.?\s*:\s*([0-9]+)", text, re.IGNORECASE)
    if m and "mobile_number" not in extracted:
        extracted["mobile_number"] = m.group(1).strip()

    # --- Guardian / emergency contact ---
    m = re.search(r"GUARDIAN\s*\n\s*(.+)", text, re.IGNORECASE)
    if m:
        extracted["emergency_name"] = m.group(1).strip()
    m = re.search(r"RELATION\s*\n\s*(.+)", text, re.IGNORECASE)
    if m:
        extracted["emergency_relation"] = m.group(1).strip()
    phones = re.findall(r"CELLPHONE NO\.?\s*[:\n]\s*([0-9]+)", text, re.IGNORECASE)
    mobile = extracted.get("mobile_number")
    guardian_phones = [p for p in phones if p != mobile]
    if guardian_phones:
        extracted["emergency_phone"] = guardian_phones[0].strip()
    elif phones:
        extracted["emergency_phone"] = phones[0].strip()

    # --- Regex fallbacks for fields not in extracted_data ---
    m = re.search(r"AGE\s*:?\s*\n?\s*(\d+)", text, re.IGNORECASE)
    if m and "age" not in extracted:
        extracted["age"] = m.group(1).strip()

    m = re.search(r"SEX\s*[:\n]\s*(\w+)", text, re.IGNORECASE)
    if m and "sex" not in extracted:
        extracted["sex"] = m.group(1).strip()

    m = re.search(r"DATE\s+OF\s+BIRTH\s*:?\s*\n?\s*(.+)", text, re.IGNORECASE)
    if m and "birthday" not in extracted:
        raw_bday = m.group(1).strip()
        try:
            parsed = datetime.strptime(raw_bday, "%B %d, %Y")
            extracted["birthday"] = parsed.strftime("%Y-%m-%d")
        except ValueError:
            extracted["birthday"] = raw_bday

    m = re.search(r"CIVIL\s+STATUS\s*:?\s*\n?\s*(.+)", text, re.IGNORECASE)
    if m and "civil_status" not in extracted:
        extracted["civil_status"] = m.group(1).strip()

    # --- Fallback: regex extraction of student ID from raw text ---
    if "patient_id" not in extracted:
        m = re.search(r"STUDENT\s*NO\.?\s*[:\n]\s*([A-Za-z0-9-]+)", text, re.IGNORECASE)
        if not m:
            m = re.search(r"\b(\d+-[A-Z])\b", text)
        if m:
            extracted["patient_id"] = m.group(1).strip()

    # --- Fallback: last/first/middle from structured name if raw parse failed ---
    if "last_name" not in extracted or "first_name" not in extracted:
        n = _extract_val(ed, "name")
        if n:
            parts = str(n).split()
            if len(parts) >= 2 and "first_name" not in extracted:
                extracted.setdefault("first_name", parts[0].title())
            if len(parts) >= 3 and "last_name" not in extracted:
                extracted.setdefault("last_name", parts[-1].title())

    return extracted


@handle_service_errors
def extract_application_form(content: bytes, filename: str) -> Dict[str, Any]:
    """OCR an application form and return mapped frontend DetailKeys.

    Reuses _run_ocr for temp-file handling and pipeline execution. No
    database writes; caller is responsible for persistence if needed.
    Raises HTTPException for empty file (400), oversized file (413),
    or unsupported type (415). Other failures become 500 via
    @handle_service_errors.
    """
    result = _run_ocr(content, filename)
    return _map_application_form_fields(result)


@handle_service_errors
def extract_document(
    file_name: str,
    content: bytes,
    patient_id: Optional[str],
    supabase: Client,
    current_user: CurrentUser,
):
    result = _run_ocr(content, file_name)
    if patient_id:
        result.extracted_data.setdefault("patient_id", patient_id)

    _OCR_RESULTS[result.document_id] = result
    logger.info("OCR extracted document %s for user %s", result.document_id, current_user.id)

    return ok(
        data=result.model_dump(),
        message="Document OCR completed successfully",
    )


@handle_service_errors
def get_ocr_result(document_id: str, supabase: Client):
    result = _OCR_RESULTS.get(document_id)
    if result is None:
        raise HTTPException(status_code=404, detail="OCR result not found")
    return ok(data=result.model_dump())


@handle_service_errors
def review_ocr_result(
    document_id: str,
    approved: bool,
    corrections: Optional[Dict[str, Any]],
    notes: Optional[str],
    supabase: Client,
    current_user: CurrentUser,
):
    result = _OCR_RESULTS.get(document_id)
    if result is None:
        raise HTTPException(status_code=404, detail="OCR result not found")

    record = apply_review(
        result,
        reviewer_id=current_user.id,
        approved=approved,
        corrections=corrections,
        notes=notes,
    )
    _OCR_RESULTS[document_id] = result

    return ok(
        data={
            "document_id": document_id,
            "review": record.model_dump(),
            "result": result.model_dump(),
        },
        message="OCR review recorded",
    )