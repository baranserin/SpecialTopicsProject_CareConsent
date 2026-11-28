import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { roleHome } from "../app/guards";
import { useSession } from "../app/session";
import { USE_MOCK } from "../api/records";
import { WalletControls, WalletNotices } from "../components/WalletControls";

/** Sign-in page (first version; replaced by the full sign-in screen in the next step). */
export function LoginPage() {
  const { wallet, sessionEnded } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (wallet.session) navigate(roleHome(wallet.session.role), { replace: true });
  }, [wallet.session, navigate]);

  return (
    <div className="notice-page login-basic">
      <img src="/logo.png" alt="CareConsent" width="168" height="35" />
      <h1>Sign in to CareConsent</h1>
      {sessionEnded && (
        <p className="notice notice-warn" role="alert">
          Your session ended because the wallet was disconnected, or the account or network changed. Nothing was
          sent. Sign in again to continue.
        </p>
      )}
      <WalletControls wallet={wallet} />
      <WalletNotices wallet={wallet} />
      {USE_MOCK && (
        <button type="button" className="btn btn-outline" onClick={() => navigate("/demo/patient/records")}>
          Explore the demo with synthetic data
        </button>
      )}
    </div>
  );
}