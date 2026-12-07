import React, { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import PatientSidebar from "/@/pages/patient/sidebar";
import PatientPageHeader from "/@/components/PatientPageHeader";
import { GenFooter } from "/@/components/GenFooter";
import { sessionManager } from "/@/utils/SessionManager";
import { ROUTES } from "/@/config/RoutePaths";
import { AdminAnimStyles } from "/@/components/adminanim.jsx";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const HIDDEN_HEADER_PATHS = [
    ROUTES.patient.appointment.bookAppointment,
    ROUTES.patient.appointment.view.route,
    `${ROUTES.patient.dashboard.medical}/record`,
    `${ROUTES.patient.dashboard.dental}/record`,
    ROUTES.patient.profile,
];

const HEART_STYLES = `
@keyframes patient-heart-pulse {
    0%, 100% { transform: scale(1); }
    14% { transform: scale(1.06); }
    28% { transform: scale(1); }
    42% { transform: scale(1.04); }
    56% { transform: scale(1); }
}
@keyframes patient-ecg-draw {
    from { stroke-dashoffset: 1; }
    to { stroke-dashoffset: 0; }
}
.patient-heart {
    transform-box: fill-box;
    transform-origin: center;
    animation: patient-heart-pulse 1.8s ease-in-out infinite;
}
.patient-ecg {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: patient-ecg-draw 2.4s ease-in-out infinite alternate;
}
@media (prefers-reduced-motion: reduce) {
    .patient-heart { animation: none; }
    .patient-ecg { animation: none; stroke-dashoffset: 0; }
}
`;

// Decorative background: mint wash, a faint wave band, a heart with an ECG line and a cross, and a dot grid.
function PatientBackground() {
    return (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <style>{HEART_STYLES}</style>

            <div
                className="absolute inset-0"
                style={{
                    background:
                        "linear-gradient(180deg, #ecf9f5 0%, #f2fbf8 22%, #f7fcfb 48%, #fafdfc 75%, #fcfefe 100%)",
                }}
            />

            <svg
                className="absolute left-0 top-0 h-[300px] w-full blur-[6px]"
                viewBox="0 0 1440 300"
                preserveAspectRatio="none"
            >
                <path
                    d="M0 0H1440V120C1280 80 1120 150 900 120S520 60 300 110S90 150 0 130Z"
                    fill="#dcf3ec"
                    opacity="0.5"
                />
            </svg>

            <div
                className="absolute right-0 top-0 h-40 w-1/2 opacity-[0.12]"
                style={{
                    backgroundImage: "radial-gradient(#2fa98f 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                    maskImage: "linear-gradient(to left, black, transparent)",
                    WebkitMaskImage: "linear-gradient(to left, black, transparent)",
                }}
            />

            <svg
                className="absolute right-[4%] top-6 h-40 w-56 text-primary/25 lg:right-[10%] lg:h-44 lg:w-64"
                viewBox="0 0 220 140"
                fill="none"
            >
                <path
                    className="patient-heart"
                    d="M110 128 C60 92 28 62 28 38 C28 20 42 10 60 10 C80 10 98 22 110 40 C122 22 140 10 160 10 C178 10 192 20 192 38 C192 62 160 92 110 128 Z"
                    fill="currentColor"
                    fillOpacity="0.12"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                />
                <polyline
                    className="patient-ecg"
                    pathLength={1}
                    points="20,72 62,72 72,54 84,94 96,42 108,72 200,72"
                    stroke="#2fa98f"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.7"
                />
            </svg>

            <svg
                className="absolute right-[34%] top-10 h-14 w-14 text-primary/20 lg:right-[38%] lg:top-12 lg:h-16 lg:w-16"
                viewBox="0 0 100 100"
                fill="currentColor"
            >
                <rect x="36" y="8" width="28" height="84" rx="12" />
                <rect x="8" y="36" width="84" height="28" rx="12" />
            </svg>

            <div className="absolute right-[2%] top-2 h-6 w-6 rounded-full bg-primary/15 lg:right-[6%] lg:top-4 lg:h-8 lg:w-8" />
        </div>
    );
}

export default function PatientLayout() {
    const [searchQuery, setSearchQuery] = useState("");
    const location = useLocation();
    const mainRef = useRef<HTMLElement>(null);

    const hideChrome = HIDDEN_HEADER_PATHS.some((path) =>
        location.pathname.startsWith(path)
    );

    useEffect(() => {
        mainRef.current?.scrollTo({ top: 0 });
    }, [location.pathname]);

    return (
        <div className="page-in layout-in relative flex h-screen w-full overflow-hidden font-sans text-textPrimary selection:bg-primary/20">
            <PatientBackground />
            <AdminAnimStyles />
            <PatientSidebar />

            <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col pt-14 lg:pt-0">
                <main
                    ref={mainRef}
                    className="min-h-0 flex-1 overflow-y-auto pb-5 pt-2 lg:pb-6 lg:pt-3"
                >
                    <div className="px-4 sm:px-6 lg:px-8">
                        {!hideChrome && (
                            <div className="slide-down">
                                <PatientPageHeader
                                    patientId={sessionManager.getUser()?.user_id || ""}
                                    searchQuery={searchQuery}
                                    setSearchQuery={setSearchQuery}
                                />
                            </div>
                        )}

                        <div key={location.pathname} className="route-in">
                            <Outlet context={{ searchQuery }} />
                        </div>
                    </div>

                    {!hideChrome && (
                        <div className="mt-10 px-4 sm:px-6 lg:px-8">
                            <GenFooter />
                        </div>
                    )}
                </main>
            </div>

            <ToastContainer position="bottom-right" autoClose={4000} />
        </div>
    );
}