import { Navigate, Outlet } from "react-router-dom";
import { sessionManager } from "/@/utils/SessionManager";
import { useAuth } from "/@/context/AuthContext";
import { ROUTES } from "/@/config/RoutePaths";

/**
 * Blocks authenticated users from visiting login pages.
 * Staff go to the staff overview, patients go to the patient overview.
 * A session with no valid role stays on the login page so the user can
 * sign in again.
 */
export default function GuestRoute(): React.JSX.Element {
    const { isAuthenticated } = useAuth();

    if (isAuthenticated || sessionManager.isAuthenticated()) {
        // Allow the staff login page to stay mounted while the
        // "are you on duty?" prompt is being answered.
        if (sessionStorage.getItem("vistra_duty_prompt_pending") === "true") {
            return <Outlet />;
        }

        if (sessionManager.isStaff()) {
            return <Navigate to={ROUTES.staff.dashboard.overview} replace />;
        }

        if (sessionManager.isPatientLike()) {
            return <Navigate to={ROUTES.patient.dashboard.overview} replace />;
        }
    }

    return <Outlet />;
}
