import { ANVIL_ACCOUNTS } from "../mocks/mockData";
import { shortHex } from "./format";

/**
 * Names for the wallet addresses the prototype knows: patient P01, the clinician and the researcher.
 * They come from the Anvil development-account convention (docs/contract-interface.md section 6),
 * the same display-only convention that labels roles.
 * Any other address is shown as an unknown wallet: a name is never guessed.
 */
const KNOWN: Record<string, { name: string; role: string }> = {
  [ANVIL_ACCOUNTS.patient.toLowerCase()]: { name: "Patient P01", role: "Patient" },
  [ANVIL_ACCOUNTS.clinician.toLowerCase()]: { name: "Dr. Clinician", role: "Clinician" },
  [ANVIL_ACCOUNTS.researcher.toLowerCase()]: { name: "Research group", role: "Researcher" },
};

export function recipientName(address: string): string | null {
  return KNOWN[address.toLowerCase()]?.name ?? null;
}

/** A recipient: the known name (if any) with the wallet address kept visible next to it. */
export function Recipient({ address }: { address: string }) {
  const known = KNOWN[address.toLowerCase()];
  return (
    <span className="recipient" title={known ? `${known.name} (${known.role}, development account) · ${address}` : address}>
      <strong className="recipient-name">{known ? known.name : "Unknown wallet"}</strong>
      <span className="mono recipient-addr">{shortHex(address, 6, 4)}</span>
    </span>
  );
}