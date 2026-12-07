
import { Bell, CalendarDays } from "lucide-react";
import { useLocation } from "react-router-dom";
import { formatDisplayDate, getGreeting } from "/@/utils/Formatters.js";
import { MascotStack } from "/@/components/adminanim";

import overviewImage from "/@/assets/images/doctor2.png";
import medicalImage from "/@/assets/images/medical.png";
import dentalImage from "/@/assets/images/dental.png";
import appointmentImage from "/@/assets/images/appointment.png";

interface PatientPageHeaderProps {
    name?: string;
    patientId?: string;
    searchQuery?: string;
    setSearchQuery?: (value: string) => void;
    unreadCount?: number;
    onNotificationsClick?: () => void;
}

// Each patient page gets its own image.
const ROUTE_IMAGES: { prefix: string; src: string }[] = [
    { prefix: "/patient/dashboard/overview", src: overviewImage },
    { prefix: "/patient/dashboard/appointments", src: appointmentImage },
    { prefix: "/patient/appointments", src: appointmentImage },
    { prefix: "/patient/dashboard/medical", src: medicalImage },
    { prefix: "/patient/dashboard/dental", src: dentalImage },
];

const DEFAULT_IMAGE = overviewImage;

const ALL_IMAGES = [
    overviewImage,
    medicalImage,
    dentalImage,
    appointmentImage,
];

function pickImage(path: string): string {
    return (
        ROUTE_IMAGES.find((entry) => path.startsWith(entry.prefix))?.src ??
        DEFAULT_IMAGE
    );
}

export default function PatientPageHeader({
    name = "",
    unreadCount = 0,
    onNotificationsClick,
}: PatientPageHeaderProps) {
    const { pathname } = useLocation();

    const headerImage = pickImage(pathname);

    // Display the patient's first name.
    const displayName = name.trim()
        ? name.trim().split(/\s+/)[0]
        : "Patient";

    return (
        <header className="mb-4 flex w-full min-w-0 items-start gap-4 sm:gap-6">

            {/* Mascot */}
            <div className="shrink-0 self-end">
                <MascotStack
                    images={ALL_IMAGES}
                    activeSrc={headerImage}
                    alt="VISTRA healthcare mascot"
                    className="h-24 w-24 sm:h-28 sm:w-28"
                />
            </div>

            {/* Header Information */}
            <div className="min-w-0 flex-1 pt-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary sm:text-xs">
                    Your health, your space
                </p>

                <h1 className="mt-1 truncate font-heading text-2xl font-bold leading-tight tracking-tight text-textPrimary sm:text-3xl">
                    {getGreeting()}, {displayName}!
                </h1>

                <p className="mt-1 text-sm text-textSecondary">
                    Let's keep your health journey on track.
                </p>

                {/* Current Date */}
                <div className="mt-2.5 inline-flex items-center gap-2 text-sm text-textSecondary">
                    <CalendarDays
                        className="h-4 w-4 text-primary"
                        strokeWidth={2}
                    />

                    <span className="whitespace-nowrap">
                        {formatDisplayDate()}
                    </span>
                </div>
            </div>

            {/* Notifications */}
            <button
                type="button"
                onClick={onNotificationsClick}
                aria-label={
                    unreadCount > 0
                        ? `Notifications, ${unreadCount} unread`
                        : "Notifications"
                }
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-textPrimary shadow-sm transition-colors hover:border-primary/40 hover:text-primaryDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
                <Bell className="h-5 w-5" strokeWidth={2} />

                {unreadCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white ring-2 ring-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                )}
            </button>

        </header>
    );
}
