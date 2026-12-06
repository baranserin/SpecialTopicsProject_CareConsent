import { useState } from "react";
import { GATEWAY_GAP } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import { EXPIRY_PRESETS } from "../../chain/grants";
import { SourceChip } from "../../components/DataCards";
import { Icon } from "../../components/icons";
import { PageHeader } from "../../components/PageHeader";

/**
 * C2: what an access request contains, and the clinician's own address for the patient.
 * Requests are created through the gateway's request API (off-chain, no transaction). That API is
 * not defined yet, so sending stays disabled and nothing is stored or sent.
 */
export function ClinicianRequestPage() {
  const { account } = useWorkspace();
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  async function copy() {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <>
      <PageHeader sources={["gateway"]} title="Request access" description="Ask a patient to share selected record versions with you for treatment." />

      <section className="panel" aria-labelledby="addr-heading">
        <header className="panel-head">
          <h2 id="addr-heading">Your wallet address</h2>
          <p className="small muted">
            A patient shares with this address from their own workspace. Until requests can be sent, give it to the patient
            directly.
          </p>
        </header>
        <div className="addr-box">
          <code className="mono addr-full">{account ?? "Not signed in"}</code>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void copy()} disabled={!account}>
            <Icon name="copy" size={15} /> Copy address
          </button>
        </div>
        <p className="small muted" role="status" aria-live="polite">
          {copied === "done" ? "Address copied." : copied === "failed" ? "Copying is blocked in this browser. Select the address and copy it by hand." : ""}
        </p>
      </section>

      <section className="panel" aria-labelledby="newreq-heading">
        <header className="panel-head">
          <div className="row">
            <h2 id="newreq-heading">New request</h2>
            <SourceChip source="gateway" />
          </div>
        </header>
        <p className="notice notice-warn" role="status">
          Sending requests needs the gateway&rsquo;s request API, {GATEWAY_GAP}. Nothing on this page is stored
          or sent.
        </p>
        <dl className="summary">
          <div>
            <dt>Patient</dt>
            <dd>Chosen from the patient references the gateway offers. No patient name or identifier is typed here.</dd>
          </div>
          <div>
            <dt>Records</dt>
            <dd>The record versions the gateway lists for that patient. The patient sees exactly this list.</dd>
          </div>
          <div>
            <dt>Purpose</dt>
            <dd>Treatment. Research requests use a separate flow and a separate approval.</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{EXPIRY_PRESETS.map((p) => p.label).join(", ")}, counted from the time the patient approves it.</dd>
          </div>
          <div>
            <dt>Cost</dt>
            <dd>None. A request is not a transaction; only the patient&rsquo;s approval is signed on the chain.</dd>
          </div>
        </dl>
        <div className="row-gap">
          <button type="button" className="btn" disabled aria-describedby="send-why">
            Send request
          </button>
          <span id="send-why" className="small muted">Disabled until the gateway is connected.</span>
        </div>
      </section>
    </>
  );
}
