import { Link, Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Clock, LogOut, RefreshCw, XCircle } from "lucide-react";
import { ROUTES } from "/@/config/RoutePaths.js";
import { AuthLayout, focusRing } from "/@/components/register/authShared";
import { useAuth } from "/@/context/AuthContext";
import { sessionManager } from "/@/utils/SessionManager";
import { getRegistrationStatus } from "/@/api/patient.api";

const actionClass = `inline-flex items-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-semibold text-textSecondary transition-colors duration-200 hover:text-textPrimary disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;

export default function PendingRegistration() {
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  const isPatient = isAuthenticated && sessionManager.isPatientLike();

  // Shares its cache with the patient route guard, so the status is read once.
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["patient", "registration-status"],
    queryFn: getRegistrationStatus,
    enabled: isPatient,
    staleTime: 30_000,
  });

  if (data?.registration_status === "approved") {
    return <Navigate to={ROUTES.patient.dashboard.overview} replace />;
  }

  const rejected = data?.registration_status === "rejected";

  const handleSignOut = async () => {
    await logout();
    navigate(ROUTES.patient.login, { replace: true });
  };

  return (
    <AuthLayout
      title={rejected ? "Registration was not approved" : "Registration is pending"}
      subtitle={
        rejected
          ? "An admin reviewed your application and did not approve it."
          : "Your application was submitted and is waiting for an admin to review it."
      }
    >
      <div className="mt-8 w-full rounded-2xl border border-border bg-surface p-6 text-left shadow-card">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              rejected ? "bg-danger/10 text-danger" : "bg-info/10 text-info"
            }`}
          >
            {rejected ? (
              <XCircle className="h-5 w-5" strokeWidth={2} />
            ) : (
              <Clock className="h-5 w-5" strokeWidth={2} />
            )}
          </span>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-textPrimary">
              {rejected ? "Not approved" : "Pending admin approval"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-textSecondary">
              {rejected
                ? "If you think this is a mistake, contact the clinic and they can review your application again."
                : "We email the address on your application once it is approved. Until then you cannot use the portal."}
            </p>
          </div>
        </div>

        {rejected && data?.rejection_reason ? (
          <p className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
            Reason: {data.rejection_reason}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isPatient ? (
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className={actionClass}
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              {isFetching ? "Checking..." : "Check again"}
            </button>
          ) : null}

          {isAuthenticated ? (
            <button type="button" onClick={handleSignOut} className={actionClass}>
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          ) : (
            <Link to={ROUTES.patient.login} className={actionClass}>
              Back to sign in
            </Link>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
