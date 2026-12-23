import { useState } from "react";

import type { LoginRequest } from "/@/api/schema/AuthSchema";
import { useAuthLogin } from "/@/hooks/UseAuthLogin";

export const PATIENT_ID_PATTERN = /^\d{8}-[SFA]$/i;

export interface PatientLoginFormState {
    idNumber: string;
    password: string;
}

export function usePatientLogin() {
    return useAuthLogin();
}

export function usePatientLoginForm() {
    const [credentials, setCredentials] = useState<PatientLoginFormState>({
        idNumber: "",
        password: "",
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setCredentials((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const toRequest = (): LoginRequest => ({
        identifier: credentials.idNumber.trim(),
        password: credentials.password,
        on_duty: false,
    });

    return { credentials, handleChange, toRequest };
}
