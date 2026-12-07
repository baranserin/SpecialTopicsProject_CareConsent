import { useWorkspace } from "../../app/workspace";
import { USE_MOCK } from "../../api/records";
import { PageHeader } from "../../components/PageHeader";
import { PatientRecords } from "../PatientRecords";

export function RecordsPage() {
  const { patient, signBlock, bumpGrants } = useWorkspace();
  return (
    <>
      <PageHeader
        sources={USE_MOCK ? ["synthetic", "chain"] : ["gateway-live", "chain"]}
        title="My records"
        description={
          USE_MOCK
            ? "Choose which record versions to share, with whom and for how long."
            : "Import synthetic records, register them on the chain, and choose which versions to share, with whom and for how long."
        }
      />
      <PatientRecords patientAddress={patient} signBlock={signBlock} onGrantCreated={bumpGrants} />
    </>
  );
}