import { useWorkspace } from "../../app/workspace";
import { PageHeader } from "../../components/PageHeader";
import { PatientRecords } from "../PatientRecords";

export function RecordsPage() {
  const { patient, signBlock, bumpGrants } = useWorkspace();
  return (
    <>
      <PageHeader sources={["synthetic", "chain"]} title="My records" description="Choose which record versions to share, with whom and for how long." />
      <PatientRecords patientAddress={patient} signBlock={signBlock} onGrantCreated={bumpGrants} />
    </>
  );
}