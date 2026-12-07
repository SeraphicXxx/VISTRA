import React, { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "/@/pages/admin/sidebar";
import StaffPageHeader from "/@/components/StaffPageHeader";
import { GenFooter } from "/@/components/GenFooter";
import { sessionManager } from "/@/utils/SessionManager";
import { AdminAnimStyles } from "/@/components/adminanim.jsx";
import {ToastContainer} from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const HIDDEN_HEADER_PATHS = [
    "/staff/medical/new",
    "/staff/medical/view",
    "/staff/dental/new",
    "/staff/dental/view",
    "/staff/patient/new",
    "/staff/appointments/view/",
    "/staff/patients/new",
    "/staff/patients/record/",
];

// Decorative background matching the mockup: a soft mint wash fading to white,
// a faint wave band across the top, and a blurred rounded cross top-right.
function StaffBackground() {
    return (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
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

            <svg
                className="absolute right-[10%] top-8 h-40 w-40 blur-[1.5px]"
                viewBox="0 0 100 100"
                fill="none"
            >
                <rect x="36" y="10" width="28" height="80" rx="12" fill="#d3f0e7" opacity="0.45" />
                <rect x="10" y="36" width="80" height="28" rx="12" fill="#d3f0e7" opacity="0.45" />
                <polyline
                    points="16,50 32,50 38,40 46,62 54,36 62,50 84,50"
                    stroke="#4cc3ad"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.3"
                />
            </svg>
        </div>
    );
}

export default function AdminLayout() {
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
            <StaffBackground />
            <AdminAnimStyles />
            <Sidebar />

            <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col pt-14 lg:pt-0">
                <main
                    ref={mainRef}
                    className="min-h-0 flex-1 overflow-y-auto pb-5 pt-2 lg:pb-6 lg:pt-3"
                >
                    <div className="px-4 sm:px-6 lg:px-8">
                        {!hideChrome && (
                            <div className="slide-down">
                                <StaffPageHeader
                                    staffId={sessionManager.getUser()?.user_id || ""}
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