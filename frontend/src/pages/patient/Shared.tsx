import { useSession } from "../../app/session";
import { useWorkspace } from "../../app/workspace";
import { GrantList } from "../../components/GrantList";
import { PageHeader } from "../../components/PageHeader";
import { AccessDenied } from "../../components/StatusMessage";
import { NETWORK_NAME } from "../../wallet/wallet";

export function SharedPage() {
  const { wallet } = useSession();
  const { mode, live, patient, grantsVersion } = useWorkspace();
  return (
    <>
      <PageHeader
        title="Shared with others"
        description="Everyone who can currently receive your records, and what you ended or let expire."
      />
      {live ? (
        <GrantList patient={patient} refreshKey={grantsVersion} />
      ) : (
        <AccessDenied
          title={mode === "demo" ? "Sign in to see what you shared" : "Wrong network"}
          detail={
            mode === "demo"
              ? "Permissions are read from the chain. The demo has no chain access. Sign in with MetaMask on Anvil as the patient to see them."
              : `Switch MetaMask to ${NETWORK_NAME} to see what you shared${wallet.onExpectedChain ? "" : "."}`
          }
        />
      )}
    </>
  );
}