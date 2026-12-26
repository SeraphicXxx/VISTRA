import { useState } from "react";
import { ID_LABELS } from "/@/components/ProfileShared";
import { SkeletonBlock } from "/@/components/SkeletonBlock";
import doctorImage from "/@/assets/images/doctor2.png";
import PersonalTab from "./PersonalTab";
import MedicalHistoryTab from "./MedicalHistoryTab";
import FamilyHistoryTab from "./FamilyHistoryTab";
import VitalSignsTab from "./VitalSignsTab";
import ExaminationResultsTab from "./ExaminationResultsTab";
import {
  samplePatient,
  type PatientProfileData,
  type PatientProfileSection,
  type PersonalInfo,
  type MedicalHistory,
  type FamilyHistory,
  type VitalSigns,
  type ExaminationResults,
} from "./patient.sample";
import { useMyProfileQuery, usePatientLatestVitalSignsQuery } from "/@/hooks/query/PatientQuery";
import { usePatientMedicalHistoryQuery } from "/@/hooks/query/PatientQuery";
import { usePatientFamilyHistoryQuery } from "/@/hooks/query/PatientQuery";
import { sessionManager } from "/@/utils/SessionManager";

interface PatientProfileProps {
  patient?: PatientProfileData;
  onEdit?: (section: PatientProfileSection) => void;
}

const tabs: { id: PatientProfileSection; label: string }[] = [
  { id: "personal", label: "Personal information" },
  { id: "medical", label: "Medical history" },
  { id: "family", label: "Family history" },
  { id: "vitals", label: "Vital signs" },
  { id: "results", label: "Examination results" },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function ProfileHero({
  name,
  patient_id,
  classification,
  course,
}: Pick<PersonalInfo, "name" | "patient_id" | "classification" | "course">) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-white px-6 py-7 sm:px-8">
      <svg
        aria-hidden
        className="pointer-events-none absolute right-0 top-0 hidden h-full w-[420px] opacity-60 md:block"
        viewBox="0 0 420 200"
        preserveAspectRatio="none"
        fill="none"
      >
        <path d="M0 140 C110 110 170 180 280 150 S380 90 420 110" stroke="#cdf0e8" strokeWidth="2" />
        <polyline
          points="250,100 266,100 272,90 280,116 288,84 296,100 330,100"
          stroke="#14b8a6"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <div
          aria-hidden
          className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-3xl font-bold text-primaryDark sm:h-28 sm:w-28"
        >
          {getInitials(name) || "?"}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primaryDark">
            Patient profile
          </p>
          <h1 className="mt-1.5 truncate font-heading text-3xl font-bold tracking-tight text-textPrimary">
            {name || "—"}
          </h1>
          <dl className="mt-3 flex flex-wrap gap-x-7 gap-y-2 text-sm">
            <div>
              <dt className="inline text-xs font-semibold uppercase tracking-wide text-textMuted">
                {ID_LABELS[classification]}{" "}
              </dt>
              <dd className="inline font-medium text-textPrimary">{patient_id || "—"}</dd>
            </div>
            {course && (
              <div>
                <dt className="inline text-xs font-semibold uppercase tracking-wide text-textMuted">
                  Course{" "}
                </dt>
                <dd className="inline font-medium text-textPrimary">{course}</dd>
              </div>
            )}

          </dl>
        </div>

      </div>

      <img
        src={doctorImage}
        alt=""
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-6 hidden h-36 w-auto object-contain lg:block xl:right-10"
      />
    </section>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
      <p className="text-sm font-medium text-red-600">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primaryDark"
      >
        Retry
      </button>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <SkeletonBlock className="h-40 rounded-2xl" />
      <SkeletonBlock className="h-12 w-full max-w-xl rounded-lg" />
      <div className="grid gap-5 lg:grid-cols-3">
        <SkeletonBlock className="h-96 rounded-2xl lg:col-span-2" />
        <SkeletonBlock className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

export default function PatientProfile({ patient: patientProp, onEdit }: PatientProfileProps) {
  const [activeTab, setActiveTab] = useState<PatientProfileSection>("personal");
  const edit = (section: PatientProfileSection) => () => onEdit?.(section);

  const user = sessionManager.getUser();
  const patientId = user?.user_id ?? "";

  const {
    data: profileData,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useMyProfileQuery();
  const {
    data: medicalHistoryData,
    isLoading: medicalLoading,
    isError: medicalError,
    refetch: refetchMedical,
  } = usePatientMedicalHistoryQuery();
  const {
    data: familyHistoryData,
    isLoading: familyLoading,
    isError: familyError,
    refetch: refetchFamily,
  } = usePatientFamilyHistoryQuery();
  const {
    data: vitalsData,
    isLoading: vitalsLoading,
    isError: vitalsError,
    refetch: refetchVitals,
  } = usePatientLatestVitalSignsQuery(patientId);

  const isLoading = profileLoading || medicalLoading || familyLoading || vitalsLoading;

  const personal: PersonalInfo = profileData
    ? {
        name: profileData.patient_name ?? "",
        classification: "student",
        patient_id: profileData.patient_id ?? "",
        birthday: profileData.birthday ?? "",
        age: profileData.age ?? 0,
        sex: profileData.sex ?? "",
        civil_status: profileData.civil_status ?? "",
        mobile_number: profileData.mobile_number ?? "",
        address: profileData.address ?? "",
        barangay: profileData.barangay ?? "",
        course: profileData.course ?? "",
        school_year: profileData.school_year ?? "",
        department: profileData.department ?? "",
      }
    : (patientProp?.personal ?? {
        name: "",
        classification: "student",
        patient_id: "",
        birthday: "",
        age: 0,
        sex: "",
        civil_status: "",
        mobile_number: "",
        address: "",
        barangay: "",
      });

  const medical: MedicalHistory =
    medicalHistoryData ??
    patientProp?.medical ?? {
      hospitalization_operation: null,
      hospitalization_year: null,
      diagnosis: null,
      allergy_medicine: null,
      allergy_food: null,
      smoking: null,
      vaping: null,
      alcohol_intake: null,
      last_menstrual_period: null,
      family_planning_method: null,
    };

  const family: FamilyHistory = familyHistoryData ?? patientProp?.family ?? { conditions: null };

  const vitals: VitalSigns = vitalsData
    ? {
        height: vitalsData.height ?? undefined,
        weight: vitalsData.weight ?? undefined,
        temperature: vitalsData.temperature ?? undefined,
        heart_rate: vitalsData.heart_rate ?? undefined,
        spo2: vitalsData.spo2 ?? undefined,
        recorded_at: vitalsData.recorded_at,
      }
    : (patientProp?.vitals ?? { recorded_at: "" });

  const results: ExaminationResults = patientProp?.results ?? samplePatient.results;

  const renderActiveTab = () => {
    switch (activeTab) {
      case "personal":
        return profileError ? (
          <ErrorState message="Failed to load personal info. Please try again." onRetry={() => refetchProfile()} />
        ) : (
          <PersonalTab {...personal} onEdit={edit("personal")} />
        );
      case "medical":
        return medicalError ? (
          <ErrorState message="Failed to load medical history. Please try again." onRetry={() => refetchMedical()} />
        ) : (
          <MedicalHistoryTab {...medical} onEdit={edit("medical")} />
        );
      case "family":
        return familyError ? (
          <ErrorState message="Failed to load family history. Please try again." onRetry={() => refetchFamily()} />
        ) : (
          <FamilyHistoryTab {...family} onEdit={edit("family")} />
        );
      case "vitals":
        return vitalsError ? (
          <ErrorState message="Failed to load vital signs. Please try again." onRetry={() => refetchVitals()} />
        ) : (
          <VitalSignsTab {...vitals} />
        );
      case "results":
        return <ExaminationResultsTab {...results} onEdit={edit("results")} />;
    }
  };

  return (
    <div className="space-y-6">
      {isLoading ? (
        <ProfileSkeleton />
      ) : (
        <>
          <ProfileHero
            name={personal.name}
            patient_id={personal.patient_id}
            classification={personal.classification}
            course={personal.course}
          />

          <div className="flex items-end justify-between gap-4 border-b border-border">
          <nav className="flex min-w-0 gap-7 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative shrink-0 pb-3.5 text-sm font-semibold transition-colors ${
                    active ? "text-primaryDark" : "text-textMuted hover:text-textPrimary"
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={edit("personal")}
            className="mb-2 shrink-0 rounded-xl border border-border bg-white px-4 py-1.5 text-sm font-semibold text-textSecondary transition-colors hover:border-primary/40 hover:text-primaryDark"
          >
            Edit profile
          </button>
          </div>

          <div key={activeTab} className="fade-in-up">
            {renderActiveTab()}
          </div>
        </>
      )}
    </div>
  );
}