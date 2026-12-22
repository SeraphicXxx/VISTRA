import { useMutation } from "@tanstack/react-query";
import axios from "axios";

import { sessionManager } from "/@/utils/SessionManager";
import { login } from "/@/api/auth.api";
import type { LoginRequest, LoginStaffResponse } from "/@/api/schema/AuthSchema";

// Staff and patient logins share the same request, session update and
// error message. Only the request mapping differs, so each hook passes it in.
type PrepareLoginRequest = (credentials: LoginRequest) => LoginRequest;

export function useAuthLogin(prepare: PrepareLoginRequest = (credentials) => credentials) {
    const mutation = useMutation({
        mutationFn: async (credentials: LoginRequest): Promise<LoginStaffResponse> => {
            const { data } = await login(prepare(credentials));

            return data;
        },

        onSuccess: (data) => {
            sessionManager.setLogin(data.user);
        },
    });

    const errorMessage = axios.isAxiosError(mutation.error)
        ? mutation.error.response?.data?.detail ?? mutation.error.message
        : mutation.error?.message ?? null;

    return {
        login: mutation.mutateAsync,
        isLoading: mutation.isPending,
        isError: mutation.isError,
        error: errorMessage,
    };
}
