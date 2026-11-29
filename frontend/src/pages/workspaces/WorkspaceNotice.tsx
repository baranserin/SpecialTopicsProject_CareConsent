import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../../app/session";
import { EmptyState } from "../../components/StatusMessage";
import { ROLE_LABEL } from "../../wallet/wallet";

interface WorkspaceNoticeProps {
  title: string;
  detail: string;
}

/** Honest placeholder for workspaces that are planned but not built yet. It shows no fake data. */
export function WorkspaceNotice({ title, detail }: WorkspaceNoticeProps) {
  const { wallet } = useSession();
  const navigate = useNavigate();
  const role = wallet.session ? ROLE_LABEL[wallet.session.role] : "";
  return (
    <div className="notice-page">
      <img src="/logo.png" alt="CareConsent" width="168" height="35" />
      <h1>{title}</h1>
      <p className="muted">Signed in as {role}.</p>
      <EmptyState title="This workspace is not available yet" detail={detail} />
      <div className="row-gap">
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            wallet.signOut();
            navigate("/login");
          }}
        >
          Sign out
        </button>
        <Link to="/login" className="link-btn">Back to sign-in</Link>
      </div>
    </div>
  );
}