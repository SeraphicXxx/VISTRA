import React, { useState } from "react";

import { LoginRequest } from "/@/api/schema/AuthSchema";
import { useAuthLogin } from "/@/hooks/UseAuthLogin";
/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

interface LoginValidationErrors {
    email?: string;
    password?: string;
}

/* -------------------------------------------------------------------------- */
/* Login Mutation                                                             */
/* -------------------------------------------------------------------------- */

export function useLogin() {
    return useAuthLogin((credentials) => ({
        identifier: credentials.identifier ?? credentials.email,
        password: credentials.password,
        on_duty: credentials.on_duty,
    }));
}

/* -------------------------------------------------------------------------- */
/* Login Form                                                                 */
/* -------------------------------------------------------------------------- */

export function useLoginForm() {
    const [credentials, setCredentials] =
        useState<LoginRequest>({
            email: "",
            password: "",
            on_duty: false,
        });

    const [validationErrors, setValidationErrors] =
        useState<LoginValidationErrors>({});

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const { name, value } = e.target;

        setCredentials((prev) => ({
            ...prev,
            [name]: value,
        }));

        // Clear the field's validation error
        // when the user starts correcting it.
        setValidationErrors((previous) => ({
            ...previous,
            [name]: undefined,
        }));
    };

    const validate = (): boolean => {
        const newErrors: LoginValidationErrors = {};

        if (!credentials.email?.trim()) {
            newErrors.email = "Staff ID is required.";
        }

        if (!credentials.password) {
            newErrors.password = "Password is required.";
        }

        setValidationErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    return {
        credentials,
        validationErrors,
        handleChange,
        validate,
    };
}
