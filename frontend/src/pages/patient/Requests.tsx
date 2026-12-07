import { USE_MOCK } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import { PageHeader } from "../../components/PageHeader";
import { RequestInbox } from "../../components/RequestInbox";

export function RequestsPage() {
  const { patient, live, signBlock, bumpGrants } = useWorkspace();
  return (
    <>
      <PageHeader
        sources={USE_MOCK ? ["chain", "gateway"] : ["chain", "gateway-live"]}
        title="Requests"
        description="Clinicians and researchers ask for access here. Nothing is shared until you approve it."
      />
      <RequestInbox patient={patient} live={live} signBlock={signBlock} onGrantCreated={bumpGrants} />
    </>
  );
}