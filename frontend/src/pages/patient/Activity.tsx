import { useWorkspace } from "../../app/workspace";
import { AccessHistory } from "../../components/AccessHistory";
import { PageHeader } from "../../components/PageHeader";

export function ActivityPage() {
  const { patient, live, mode } = useWorkspace();
  return (
    <>
      <PageHeader
        sources={["chain", "gateway-live"]}
        title="Activity"
        description="Records the gateway released on a recipient's request, checked against the chain."
      />
      <AccessHistory patient={patient} live={live} demo={mode === "demo"} />
    </>
  );
}