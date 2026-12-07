import { Navigate, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ROUTES } from "/@/config/RoutePaths";
import { useAuth } from "/@/context/AuthContext";
import { sessionManager } from "/@/utils/SessionManager";
import { apiClient } from "/@/api/axios_client";
import { API_ENDPOINTS } from "/@/config/ApiConfig";

function LoadingScreen() {
    return (
        <div
            role="status"
            aria-live="polite"
            className="flex min-h-screen items-center justify-center bg-[linear-gradient(135deg,#e3f6f2_0%,#f3fafa_45%,#e6f1fb_100%)] px-6"
        >
            <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl bg-surface px-8 py-10 shadow-card">
                <img src="/Vistralogo.png" alt="Vistra" className="h-9 w-auto object-contain" />

                <div className="flex flex-col items-center gap-1 text-center">
                    <p className="font-heading text-base font-semibold text-textPrimary">
                        Loading
                    </p>
                    <p className="text-sm text-textMuted">Please wait a moment.</p>
                </div>

                <div className="h-0.5 w-24 overflow-hidden rounded-full bg-border">
                    <div className="h-full w-1/2 rounded-full bg-primary motion-safe:animate-[loading-slide_1.2s_ease-in-out_infinite]" />
                </div>
            </div>

            <style>{`
                @keyframes loading-slide {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(200%); }
                }
            `}</style>
        </div>
    );
}

export default function ProtectedPatientRoute(): React.JSX.Element {
    const { isAuthenticated } = useAuth();

    const isPatient = isAuthenticated && sessionManager.isAuthenticated() && sessionManager.isPatientLike();

    const { data, isLoading } = useQuery({
        queryKey: ["patient", "registration-status"],
        queryFn: async () => {
            const { data } = await apiClient(API_ENDPOINTS.patient.registration_status);
            return data as { registration_status?: string } | null;
        },
        enabled: isPatient,
        staleTime: 30_000,
    });

    // Cross-tab sync: a logout in another tab clears shared storage and
    // this guard re-renders, kicking the patient out immediately.
    if (!isAuthenticated || !sessionManager.isAuthenticated()) {
        return <Navigate to={ROUTES.patient.login} replace />;
    }

    if (!sessionManager.isPatientLike()) {
        return <Navigate to={ROUTES.staff.dashboard.overview} replace />;
    }

    if (isLoading) {
        return <LoadingScreen />;
    }

    const status = data?.registration_status;
    if (status && status !== "approved") {
        return <Navigate to={ROUTES.patient.pending} replace />;
    }

    return <Outlet />;
}