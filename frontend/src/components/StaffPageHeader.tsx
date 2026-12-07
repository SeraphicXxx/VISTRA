import { Bell } from "lucide-react";
import { useLocation } from "react-router-dom";
import {
    formatDisplayDate,
    getClinicOperationState,
    getGreeting,
} from "../utils/Formatters";
import { useStaffInfo } from "../hooks/StaffInfo";
import { MascotStack } from "/@/components/adminanim";
import overviewImage from "/@/assets/images/doctor2.png";
import medicalImage from "/@/assets/images/medical.png";
import dentalImage from "/@/assets/images/dental.png";
import appointmentImage from "/@/assets/images/appointment.png";
import managementImage from "/@/assets/images/management.png";

interface StaffPageHeaderProps {
    staffId: string;
    searchQuery: string;
    setSearchQuery: (value: string) => void;
}

// Each page gets its own image. Matching is by route prefix, so sub-pages follow their section.
const ROUTE_IMAGES: { prefix: string; src: string }[] = [
    { prefix: "/staff/dashboard/overview", src: overviewImage },
    { prefix: "/staff/overview", src: overviewImage },
    { prefix: "/staff/dashboard/medical", src: appointmentImage },
    { prefix: "/staff/medical", src: appointmentImage },
    { prefix: "/staff/dashboard/dental", src: dentalImage },
    { prefix: "/staff/dental", src: dentalImage },
    { prefix: "/staff/dashboard/appointments", src: medicalImage },
    { prefix: "/staff/appointments", src: medicalImage },
    { prefix: "/staff/dashboard/patients", src: managementImage },
    { prefix: "/staff/patient", src: managementImage },
    { prefix: "/staff/access", src: managementImage },
];

const DEFAULT_IMAGE = overviewImage;

// Every mascot is mounted once in the stack, so switching pages only changes which one is visible.
const ALL_IMAGES = [overviewImage, medicalImage, dentalImage, appointmentImage, managementImage];

function pickImage(path: string): string {
    return ROUTE_IMAGES.find((entry) => path.startsWith(entry.prefix))?.src ?? DEFAULT_IMAGE;
}

export default function StaffPageHeader({
    staffId,
}: StaffPageHeaderProps) {
    const { pathname } = useLocation();
    const { staffData, isLoading } = useStaffInfo(staffId);
    const clinicState = getClinicOperationState();

    const headerImage = pickImage(pathname);

    const displayName = isLoading
        ? "Loading..."
        : `Dr. ${staffData?.getDisplayName() ?? "Staff"}`;

    return (
        <header className="flex w-full min-w-0 items-center justify-between gap-4 border-b border-border pb-4 pt-3 sm:gap-6 sm:pb-5 sm:pt-5 lg:pt-6">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                <MascotStack
                    images={ALL_IMAGES}
                    activeSrc={headerImage}
                    alt="Doctor waving"
                    className="h-16 w-16 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
                />

                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary sm:text-sm">
                        {getGreeting()}
                    </p>
                    <h1 className="mt-0.5 truncate font-heading text-xl font-bold leading-tight tracking-tight text-textPrimary sm:text-2xl lg:text-3xl">
                        {displayName}
                    </h1>
                    <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-textSecondary">
                        <span className="whitespace-nowrap">{formatDisplayDate()}</span>
                        <span aria-hidden="true" className="text-textMuted">
                            |
                        </span>
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-success/25 bg-white px-3 py-1 text-xs font-medium text-success">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
                            Clinic {clinicState}
                        </span>
                    </div>
                </div>
            </div>

            <button
                type="button"
                aria-label="Notifications"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-textSecondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
                <Bell className="h-5 w-5" strokeWidth={2} />
            </button>
        </header>
    );
}