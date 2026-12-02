const isProd = import.meta.env.VITE_IS_PROD === "true";

export const getApiUrl = () => {
    return isProd
        ? import.meta.env.VITE_PROD_API_URL
        : import.meta.env.VITE_LOCAL_API_URL;
};

// API major version prefix. Must match backend main.py API_V1_PREFIX.
// Health check stays unversioned by design.
const API_V1 = "/api/v1";

export const API_ENDPOINTS = {
    public: {
        health_check: "/api/health",
    },
    auth:{
        login: `${API_V1}/auth/login/`,
        refresh_token: `${API_V1}/auth/refresh/`,
        logout: `${API_V1}/auth/logout/`,
    },
    staff: {
        create_staff: `${API_V1}/staff/`,
        get_all_staff: `${API_V1}/staff/`,
        getStaffById: (staffId: string) => `${API_V1}/staff/${staffId}/`,
        delete_staff: (staffId: string) => `${API_V1}/staff/${staffId}/`,
        update_staff_access: (staffId: string) => `${API_V1}/staff/${staffId}/access`,
    },
    patient: {
        get_patients: `${API_V1}/patients/`,
        create_patient: `${API_V1}/patients/`,
        get_all_patient_profile: `${API_V1}/patients/profiles/`,
        get_summary_record: (patientId: string) => `${API_V1}/patients/profiles/${patientId}/`,
        get_my_profile: `${API_V1}/patients/profiles/me/`,
        get_patient_by_id: (patientId: string) => `${API_V1}/patients/${patientId}/`,
        update_patient_profile: (patientId: string) => `${API_V1}/patients/${patientId}/`,
        get_patient_medical_tab: `${API_V1}/patients/record/medical-tab/`,
        get_patient_dental_tab: `${API_V1}/patients/record/dental-tab/`,
        get_patient_medical_record: (medicalId: string) => `${API_V1}/patients/record/medical/${medicalId}`,
        get_patient_dental_record: (dentalId: string) => `${API_V1}/patients/record/dental/${dentalId}`,
        get_patient_medical_history: `${API_V1}/patients/record/medical-history/`,
        get_patient_family_history: `${API_V1}/patients/record/family-history/`,
        get_patient_medical_dental_summary: `${API_V1}/patients/summary/medical-dental/`,
        get_latest_vital_signs: (patientId: string) => `${API_V1}/vital-signs/patient/${patientId}/latest`,
        pre_register: `${API_V1}/patients/pre_register`,
        registrations: (status: string = "pending") => `${API_V1}/patients/registrations?status_filter=${status}`,
        review_registration: (patientId: string) => `${API_V1}/patients/${patientId}/registration`,
        registration_status: `${API_V1}/patients/registration-status`,
        confirm_email: `${API_V1}/patients/confirm-email`,
    },
    profilePicture: {
        upload: `${API_V1}/profile-picture/upload`,
        get: `${API_V1}/profile-picture/me`,
        getPatient: (patientId: string) => `${API_V1}/profile-picture/patient/${patientId}`,
    },
    ocr: {
        application_form: `${API_V1}/ocr/application-form`,
    },
    attachment: {
        patient_upload: `${API_V1}/attachments/patient/upload`,
        get_by_patient: (patientId: string) => `${API_V1}/attachments/patient/${patientId}`,
        get_my: `${API_V1}/attachments/patient/me`,
    },
    appointment: {
        create_appointment: `${API_V1}/appointments/`,
        get_appointment: `${API_V1}/appointments/`,
        get_appointment_by_id: (patient_id: string, appointment_id: string) => `${API_V1}/appointments/${patient_id}/${appointment_id}`,
        update_appointment: (patient_id: string, appointment_id: string) => `${API_V1}/appointments/${patient_id}/${appointment_id}/`,
    },
    dental: {
        create_dental_visit: `${API_V1}/dental/`,
        get_dental_visit: `${API_V1}/dental/`,
        get_dental_record: (patientId: string, dentalId: string) => `${API_V1}/dental/${patientId}/${dentalId}`,
        update_dental_visit: (patientId: string, dentalId: string) => `${API_V1}/dental/${patientId}/${dentalId}/`,
    },
    medical: {
        create_medical_visit: `${API_V1}/medical/`,
        get_medical_visit: `${API_V1}/medical/`,
        get_medical_record: (patientId: string, medicalId: string) => `${API_V1}/medical/${patientId}/${medicalId}`,
        update_medical_visit: (patientId: string, medicalId: string) => `${API_V1}/medical/${patientId}/${medicalId}/`,
    },
    overview: {
        get_stats: `${API_V1}/overview/stats/`,
    },
    screening: {
        predict: `${API_V1}/screening/predict`,
    },
    email: {
        send: `${API_V1}/email/send/`,
    },
    audit: {
        get_logs: `${API_V1}/audit/logs`,
    }
};