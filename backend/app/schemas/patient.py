from datetime import date
from typing import Any, ClassVar, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.enums.civil_status import CivilStatus
from app.enums.sex import Sex
from app.enums.personal_history import Results as ResultsEnum
from app.utils.name_utils import separate_name
from app.utils.validator.common import confirm_mobile_number, confirm_not_blank, confirm_birthday


class Patient(BaseModel):
    id: UUID
    patient_id: str
    email: str | None = None
    created_by: str | None = None
    registration_status: str = "approved"


class PatientProfile(BaseModel):
    patient_id: str
    first_name: str
    middle_name: str | None = None
    last_name: str
    birthday: date
    age: int
    sex: Sex
    complete_address: str
    barangay: str
    civil_status: CivilStatus
    course: str | None = None
    contact_no: str | None = None
    school_year: str | None = None
    department: str | None = None
    section: str | None = None
    position: str | None = None
    person_type: str | None = None
    emergency_name: str | None = None
    emergency_relation: str | None = None
    emergency_phone: str | None = None


class RegistrationReviewRequest(BaseModel):
    status: str
    rejection_reason: str | None = None


class CreatePatientRequest(BaseModel):
    patient_id: str = Field(..., min_length=1, max_length=50)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    registration_status: str = Field(default="approved")
    created_by: str | None = Field(default=None)

    name: str = Field(..., min_length=2, max_length=150)
    address: str = Field(..., min_length=1, max_length=255)
    age: int = Field(..., ge=0, le=150)
    barangay: str = Field(..., min_length=1, max_length=100)
    birthday: date

    mobile_number: str = Field(..., min_length=10, max_length=15)

    emergency_name: str | None = Field(default=None, max_length=150)
    emergency_relation: str | None = Field(default=None, max_length=100)
    emergency_phone: str | None = Field(default=None, max_length=15)

    sex: Sex
    civil_status: CivilStatus
    # Patient endpoint creates system users only. Admin/staff
    # accounts are the staff-management page's responsibility
    # (POST /staff/); anything else 422s here.
    classification: Literal["student", "faculty", "professor", "university_staff"]

    course: str | None = None
    school_year: str | None = None
    section: str | None = None
    department: str | None = None
    position: str | None = None

    # Account email (stored on PATIENT table)
    email: str | None = Field(default=None, max_length=255)

    # Medical history form fields (from MedicalHistoryForm component)
    hospitalization_year: int | None = Field(default=None, ge=1900, le=2100)
    hospitalization_operation: str | None = Field(default=None, max_length=255)
    diagnosis: str | None = Field(default=None, max_length=255)
    allergy_medicine: str | None = Field(default=None, max_length=255)
    allergy_food: str | None = Field(default=None, max_length=255)
    smoking: str | None = None
    vaping: str | None = None
    alcohol_intake: str | None = None
    contraceptive_method: str | None = Field(default=None, max_length=255)
    sexual_activity: str | None = None

    # Family history (stored as jsonb "conditions" on FAMILY_MEDICAL_HISTORY)
    family_history: list[str] | None = Field(default=None, max_length=255)
    family_history_others: str | None = Field(default=None, max_length=255)

    # Vitals (stored on VITAL_SIGNS table)
    height: float | None = Field(default=None, gt=0, description="Patient height, in centimeters")
    weight: float | None = Field(default=None, gt=0, description="Patient weight, in kilograms")
    temperature: float | None = Field(default=None, ge=25, le=45)
    heart_rate: int | None = Field(default=None, ge=0, le=300)
    spo2: float | None = Field(default=None, ge=0, le=100)
    # Frontend field names (mapped to DB columns above in service layer)
    blood_pressure: str | None = Field(default=None, max_length=20)
    respiratory_rate: str | None = Field(default=None, max_length=10)

    # Results
    chest_xray: str | None = None
    cbc: str | None = None
    urinalysis: str | None = None

    # Recommendation
    recommendation: str | None = Field(default=None, max_length=255)

    def to_patient_profile(self) -> PatientProfile:
        name = separate_name(self.name)

        return PatientProfile(
            patient_id=self.patient_id,
            first_name=name.first_name,
            middle_name=name.middle_name,
            last_name=name.last_name,
            birthday=self.birthday,
            age=self.age,
            sex=self.sex,
            complete_address=self.address,
            barangay=self.barangay,
            civil_status=self.civil_status,
            course=self.course,
            contact_no=self.mobile_number,
            school_year=self.school_year,
            department=self.department,
            section=self.section,
            position=self.position,
            person_type=self.classification,
            emergency_name=self.emergency_name,
            emergency_relation=self.emergency_relation,
            emergency_phone=self.emergency_phone,

        )

    @field_validator("classification", mode="before")
    @classmethod
    def normalize_classification(cls, value):
        if isinstance(value, str):
            return value.strip().lower()

        return value

    @field_validator("patient_id", "name", "address", "barangay")
    @classmethod
    def validate_not_blank(cls, value: str):
        return confirm_not_blank(value)

    @field_validator("name")
    @classmethod
    def validate_name_format(cls, value: str) -> str:
        separate_name(value)

        return value

    @field_validator("birthday")
    @classmethod
    def validate_birthday(cls, value: date):
        return confirm_birthday(value)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        return confirm_mobile_number(value)


class UpdatePatientProfileRequest(BaseModel):
    birthday: date | None = None
    age: int | None = Field(default=None, ge=0, le=150)
    sex: Sex | None = None
    civil_status: CivilStatus | None = None
    mobile_number: str | None = Field(default=None, min_length=10, max_length=15)
    barangay: str | None = Field(default=None, min_length=1, max_length=100)
    complete_address: str | None = Field(default=None, min_length=1, max_length=255)

    # Request field -> PATIENT_PROFILE column. Single source of
    # truth for which fields are editable (mirrors to_patient_profile).
    PROFILE_UPDATE_MAP: ClassVar[dict[str, str]] = {
        "birthday": "birthday",
        "age": "age",
        "sex": "sex",
        "civil_status": "civil_status",
        "mobile_number": "contact_no",
        "barangay": "barangay",
        "complete_address": "complete_address",
    }

    def to_profile_update(self) -> dict[str, Any]:
        updatable = {
            self.PROFILE_UPDATE_MAP[key]: value
            for key, value in self.model_dump(
                mode="json", exclude_unset=True
            ).items()
            if key in self.PROFILE_UPDATE_MAP
        }

        if not updatable:
            raise ValueError(
                "At least one of the following fields must be provided: "
                + ", ".join(self.PROFILE_UPDATE_MAP)
            )

        return updatable

    @field_validator("barangay", "complete_address")
    @classmethod
    def validate_not_blank(cls, value: str | None):
        if value is None:
            return value

        return confirm_not_blank(value)

    @field_validator("birthday")
    @classmethod
    def validate_birthday(cls, value: date | None):
        if value is None:
            return value

        return confirm_birthday(value)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str | None) -> str | None:
        if value is None:
            return value

        return confirm_mobile_number(value)


class CreateMedicalhistory(BaseModel):
    hostpitalization_operation: str | None = Field(default=None, max_length=255)
    hostpitalization_year: int | str | None = None
    # Optional: the registration form does not require these, so empty values must not fail validation.
    diagnosis: str | None = Field(default=None, max_length=255)
    allergy_medicine: str | None = Field(default=None, max_length=255)
    allergy_food: str | None = Field(default=None, max_length=255)
    Smoking: str | None = None
    Vaping: str | None = None
    alcohol_intake: str | None = None
    family_planning_method: str | None = Field(default=None, max_length=255)

    def to_db_dict(self, patient_id: str) -> dict:
        def _to_bool(val: str | None) -> bool | None:
            if not val or val in ("None", "none", "NONE"):
                return None
            return bool(val)

        hospitalization_year = self.hostpitalization_year
        if hospitalization_year is not None:
            hospitalization_year = str(hospitalization_year)

        return {
            "patient_id": patient_id,
            "hospitalization_operation": self.hostpitalization_operation or "",
            "hospitalization_year": hospitalization_year,
            "diagnosis": self.diagnosis,
            "allergy_medicine": self.allergy_medicine,
            "allergy_food": self.allergy_food,
            "smoking": _to_bool(self.Smoking),
            "vaping": _to_bool(self.Vaping),
            "alcohol_intake": _to_bool(self.alcohol_intake),
            "family_planning_method": self.family_planning_method,
        }

class FamilyHistory(BaseModel):
    """FAMILY_MEDICAL_HISTORY write payload.

    The live table has one jsonb column, ``conditions``, that holds the
    list of conditions. The form sends two fields (``family_history``
    checkboxes and ``family_history_others``), so ``from_parts`` merges
    them into that list.
    """

    conditions: list[str] | None = Field(default=None, description="List of family medical conditions")

    @classmethod
    def from_parts(
        cls,
        family_history: list[str] | None,
        family_history_others: str | None,
    ) -> "FamilyHistory":
        conditions: list[str] = []
        for value in family_history or []:
            text = str(value).strip()
            if text and text not in conditions:
                conditions.append(text)
        other = (family_history_others or "").strip()
        if other and other not in conditions:
            conditions.append(other)
        return cls(conditions=conditions)

    def to_db_dict(self, patient_id: str) -> dict:
        return {
            "patient_id": patient_id,
            "conditions": list(self.conditions or []),
        }

class PatientResults(BaseModel): 
    Chest_Xray : ResultsEnum | str = "Normal"
    CBC : ResultsEnum | str = "Normal"
    Urinalysis: ResultsEnum | str = "Normal"
    recommendation: str | None = Field(default=None, max_length=255)

    def to_db_dict(self, patient_id: str) -> dict:
        return{
            "patient_id" : patient_id,
            "chest_xray" : self.Chest_Xray.value if isinstance(self.Chest_Xray, ResultsEnum) else self.Chest_Xray,
            "cbc" : self.CBC.value if isinstance(self.CBC, ResultsEnum) else self.CBC,
            "urinalysis" : self.Urinalysis.value if isinstance(self.Urinalysis, ResultsEnum) else self.Urinalysis,
            "recommendation" : self.recommendation
        }

class FullFormRequest(BaseModel):
    medical: CreateMedicalhistory
    family: FamilyHistory
    results: PatientResults

class PatientRecord(BaseModel):
    id: int
    date: str
    title: str
    notes: str | None
    staff_id: str
    provider: str