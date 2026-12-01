import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { USE_MOCK } from "../api/records";
import { LoginPage } from "../pages/Login";
import { ActivityPage } from "../pages/patient/Activity";
import { OverviewPage } from "../pages/patient/Overview";
import { RecordsPage } from "../pages/patient/Records";
import { RequestsPage } from "../pages/patient/Requests";
import { SharedPage } from "../pages/patient/Shared";
import { ClinicianAccessPage } from "../pages/clinician/Access";
import { ClinicianQueriesPage } from "../pages/clinician/Queries";
import { ClinicianRequestPage } from "../pages/clinician/RequestAccess";
import { ResearcherNewRequestPage } from "../pages/researcher/NewRequest";
import { ResearcherRequestsPage } from "../pages/researcher/Requests";
import { WorkspaceNotice } from "../pages/workspaces/WorkspaceNotice";
import { RequireRole, roleHome } from "./guards";
import { useSession } from "./session";
import { Shell } from "./Shell";

/** Patient pages are shared by the live workspace and the demo; only the surrounding mode differs. */
const patientPages = (
  <>
    <Route path="overview" element={<OverviewPage />} />
    <Route path="records" element={<RecordsPage />} />
    <Route path="requests" element={<RequestsPage />} />
    <Route path="shared" element={<SharedPage />} />
    <Route path="activity" element={<ActivityPage />} />
  </>
);

/** "/" sends people where they belong. Old `?preview=1&view=...` links keep working (as the demo). */
function Home() {
  const { wallet } = useSession();
  const [params] = useSearchParams();
  if (params.get("preview") === "1" && USE_MOCK) {
    const view = { requests: "requests", grants: "shared", history: "activity" }[params.get("view") ?? ""] ?? "records";
    // Only the two known demo states are carried over; any other value is dropped.
    const demoParam = params.get("demo");
    const scenario = demoParam === "empty" || demoParam === "unavailable" ? demoParam : null;
    return <Navigate to={`/demo/patient/${view}${scenario ? `?demo=${scenario}` : ""}`} replace />;
  }  return <Navigate to={wallet.session ? roleHome(wallet.session.role) : "/login"} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Demo: synthetic data only, never touches the wallet, the chain or a gateway. */}
      {USE_MOCK && (
        <Route path="/demo/patient" element={<Shell mode="demo" />}>
          <Route index element={<Navigate to="overview" replace />} />
          {patientPages}
        </Route>
      )}

      <Route
        path="/patient"
        element={
          <RequireRole role="patient">
            <Shell mode="live" />
          </RequireRole>
        }
      >
        <Route index element={<Navigate to="overview" replace />} />
        {patientPages}
      </Route>

      {/* Clinician: permissions are read from the chain; requests and queries wait for the gateway. */}
      <Route
        path="/clinician"
        element={
          <RequireRole role="clinician">
            <Shell mode="live" role="clinician" />
          </RequireRole>
        }
      >
        <Route index element={<Navigate to="access" replace />} />
        <Route path="access" element={<ClinicianAccessPage />} />
        <Route path="queries" element={<ClinicianQueriesPage />} />
        <Route path="request" element={<ClinicianRequestPage />} />
        <Route path="*" element={<Navigate to="access" replace />} />
      </Route>
      {/* Researcher: requests, credits, funding and refunds on chain; terms and exports wait for the gateway. */}
      <Route
        path="/researcher"
        element={
          <RequireRole role="researcher">
            <Shell mode="live" role="researcher" />
          </RequireRole>
        }
      >
        <Route index element={<Navigate to="requests" replace />} />
        <Route path="requests" element={<ResearcherRequestsPage />} />
        <Route path="new" element={<ResearcherNewRequestPage />} />
        <Route path="*" element={<Navigate to="requests" replace />} />
      </Route>
      <Route
        path="/unsupported"
        element={<WorkspaceNotice title="Account not supported" detail="This wallet account has no CareConsent workspace. Sign in with a patient, clinician or researcher account." />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}