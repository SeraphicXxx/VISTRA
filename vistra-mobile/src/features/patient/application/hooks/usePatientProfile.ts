import { useQuery } from "@tanstack/react-query";
import { patientService } from "@/features/patient/data/api/patientService";
import {
  mapFamilyHistoryRecord,
  mapMedicalHistoryRecord,
  mapProfileSummaryToPersonal,
} from "@/features/patient/data/mappers/profileMapper";
import { assertSuccess } from "@/features/patient/application/assertSuccess";

export function usePatientProfile() {
  return useQuery({
    queryKey: ["patient", "profile"],
    queryFn: async () => {
      const result = await patientService.getProfile();
      return mapProfileSummaryToPersonal(assertSuccess(result as any));
    },
  });
}

export function usePatientMedicalHistory() {
  return useQuery({
    queryKey: ["patient", "medical-history"],
    queryFn: async () => {
      const result = await patientService.getMedicalHistory();
      // A patient without a history row gets 404; show an empty tab.
      if (!result.success && result.code === 404) {
        return mapMedicalHistoryRecord({});
      }
      return mapMedicalHistoryRecord(assertSuccess(result as any));
    },
  });
}

export function usePatientFamilyHistory() {
  return useQuery({
    queryKey: ["patient", "family-history"],
    queryFn: async () => {
      const result = await patientService.getFamilyHistory();
      // A patient without a family history row gets 404; show an empty tab.
      if (!result.success && result.code === 404) {
        return mapFamilyHistoryRecord({});
      }
      return mapFamilyHistoryRecord(assertSuccess(result as any));
    },
  });
}
