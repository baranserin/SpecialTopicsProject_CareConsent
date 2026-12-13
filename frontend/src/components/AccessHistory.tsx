import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NotOfferedError } from "../api/gateway";
import { USE_MOCK } from "../api/records";
import { demoChainEvidence, loadDemoReceipts, loadReceipts } from "../api/receipts";
import { listGrants } from "../chain/grants";
import { listReleasesForGrants, type OnChainRelease } from "../chain/releases";
import { verifyRelease, type Verification } from "../chain/receipts";
import { PURPOSE_LABEL, type AccessReceipt, type Address } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { Recipient } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

interface Row {
  releaseId: string;
  grantee: Address;
  purpose: number;
  /** Chain block time, or the gateway's; null when neither is known (shown as "Not available"). */
  recordedAt: number | null;
  commitment: string;
  chain: OnChainRelease | null;
  receipt: AccessReceipt | undefined;
  /** True when the receipt comes from the synthetic demo source, never from a real gateway. */
  demo: boolean;
  /** Demo only: checked against a made-up commitment, never against a chain. */
  syntheticChain: boolean;
  verification: Verification;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: Row[]; gatewayNote: string | null }
  | { kind: "unavailable"; detail: string };

const VERIFICATION_TEXT: Record<string, { label: string; className: string; note: string }> = {
  verified: {
    label: "Verified",
    className: "badge-ok",
    note: "The SHA-256 of the encrypted receipt bytes equals the commitment confirmed on chain.",
  },
  "unverified:no-chain-event": {
    label: "Not verified",
    className: "badge-neutral",
    note: "No commitment for this receipt was found on chain, so it cannot be checked.",
  },
  "unverified:no-details": {
    label: "Not verified",
    className: "badge-neutral",
    note: `The release is recorded on chain, but its encrypted receipt is not available (${USE_MOCK ? "the gateway is not connected" : "the gateway did not provide it"}).`,
  },
  "failed:receipt-altered": {
    label: "Verification failed",
    className: "badge-bad",
    note: "The encrypted receipt bytes do not match their own commitment. Treat the receipt as modified.",
  },
  "failed:chain-mismatch": {
    label: "Verification failed",
    className: "badge-bad",
    note: "The chain holds a different commitment for this release.",
  },
};

/** Demo rows checked against a made-up commitment must not claim a chain. */
const SYNTHETIC_NOTE: Record<string, string> = {
  verified: "Demo: the SHA-256 of the stand-in receipt bytes equals the made-up demo commitment. No chain is read.",
  "failed:chain-mismatch": "Demo: the made-up demo commitment is a different commitment from these receipt bytes. No chain is read.",
};

function verificationKey(v: Verification): string {
  return v.kind === "verified" ? "verified" : `${v.kind}:${v.reason}`;
}

/**
 * Patient access history. In live mode (signed in on the local chain) the rows are the real
 * ReleaseRecorded events for the patient's grants; receipt details come from the gateway receipt
 * source when it exists. In preview there is no chain, so only labelled demo receipts are shown and
 * nothing can be "verified".
 */
export function AccessHistory({ patient, live, demo = false }: { patient: Address; live: boolean; demo?: boolean }) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  // Only the newest load may update the page: an older, slower one (a second Refresh, another account,
  // or React's double effect in development) must never replace a newer result.
  const latestLoad = useRef(0);

  const refresh = useCallback(async () => {
    const run = ++latestLoad.current;
    const isLatest = () => run === latestLoad.current;
    setLoad({ kind: "loading" });

    // Receipts: GET /api/receipts with the gateway connected, labelled demo receipts otherwise.
    // The demo never calls the gateway.
    let receipts: AccessReceipt[] = [];
    let gatewayNote: string | null = null;
    try {
      receipts = await (demo ? loadDemoReceipts() : loadReceipts());
    } catch (e) {
      gatewayNote =
        e instanceof NotOfferedError
          ? "Receipt details are not available yet: the gateway does not offer them. Without them no release can be marked Verified."
          : "Receipt details could not be loaded from the gateway. Without them no release can be marked Verified.";
    }
    const byRelease = new Map(receipts.map((r) => [r.releaseId.toLowerCase(), r]));

    try {
      const rows: Row[] = [];
      const seen = new Set<string>();

      if (live) {
        const { rows: grants } = await listGrants(patient);
        const releases = await listReleasesForGrants(grants.map((g) => g.grant.grantId));
        for (const c of releases) {
          const receipt = byRelease.get(c.releaseId.toLowerCase());
          seen.add(c.releaseId.toLowerCase());
          rows.push({
            releaseId: c.releaseId,
            grantee: c.grantee,
            purpose: c.purpose,
            recordedAt: c.recordedAt,
            commitment: c.receiptCommitment,
            chain: c,
            receipt,
            demo: receipt !== undefined && USE_MOCK,
            syntheticChain: false,
            verification: verifyRelease(c.receiptCommitment, receipt),
          });
        }
      }

      // Receipts without a chain event (demo receipts, or a gateway receipt the chain does not hold):
      // shown, and never "verified" against a real chain. Only synthetic ones carry the demo label.
      // The demo checks its synthetic receipts against synthetic, labelled commitments instead.
      const evidence = demo ? demoChainEvidence() : new Map<string, string>();
      for (const r of receipts) {
        if (seen.has(r.releaseId.toLowerCase())) continue;
        const synthetic = evidence.get(r.releaseId.toLowerCase()) ?? null;
        rows.push({
          releaseId: r.releaseId,
          grantee: r.grantee,
          purpose: r.purpose,
          recordedAt: r.recordedAt,
          commitment: r.receiptCommitment,
          chain: null,
          receipt: r,
          demo: demo || USE_MOCK,
          syntheticChain: synthetic !== null,
          verification: verifyRelease(synthetic as AccessReceipt["receiptCommitment"] | null, r),
        });
      }

      rows.sort((a, b) => (b.recordedAt ?? -1) - (a.recordedAt ?? -1));
      if (isLatest()) setLoad({ kind: "ready", rows, gatewayNote });
    } catch {
      if (isLatest()) setLoad({
        kind: "unavailable",
        detail: "The release events could not be read from the chain. Check that Anvil is running and the contracts are deployed.",
      });
    }
  }, [live, patient, demo]);

  useEffect(() => {
    void refresh();
    return () => {
      latestLoad.current += 1; // a load still running for an earlier patient or mode is ignored
    };
  }, [refresh]);

  const counts = useMemo(() => {
    const c = { verified: 0, unverified: 0, failed: 0 };
    if (load.kind === "ready") for (const r of load.rows) c[r.verification.kind] += 1;
    return c;
  }, [load]);

  if (load.kind === "loading") return <Loading label="Loading activity…" />;
  if (load.kind === "unavailable") return <ServiceUnavailable detail={load.detail} onRetry={() => void refresh()} />;

  return (
    <section className="panel" aria-labelledby="history-heading">
      <header className="panel-head">
        <div className="row">
          <h2 id="history-heading">Releases</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
        <p className="small muted">
          Each entry is a release the gateway made on a recipient's request. A release does not mean the person opened
          or read the data, and copies that were already delivered cannot be recalled.
        </p>
        {!live && (
          <p className="notice notice-info" role="note">
            Preview: these are synthetic demo receipts. Connect MetaMask to Anvil and sign in to read real release events
            from the chain.
            {demo &&
              " Their checks use made-up demo commitments, not a chain: a Verified here only shows what a matching receipt looks like."}
          </p>
        )}
        {load.gatewayNote && (
          <p className="notice notice-info" role="note">
            {load.gatewayNote}
          </p>
        )}
      </header>

      {load.rows.length === 0 ? (
        <EmptyState
          title="No releases yet"
          detail="The gateway has not released any of your records. This is not an error."
        />
      ) : (
        <>
          <div className="verify-summary">
            <div className="credit-bar" role="img" aria-label={`${counts.verified} verified, ${counts.unverified} not verified, ${counts.failed} failed`}>
              {(["verified", "unverified", "failed"] as const).map((k) =>
                counts[k] > 0 ? <span key={k} className={`credit-seg vseg-${k}`} style={{ width: `${(counts[k] / load.rows.length) * 100}%` }} /> : null,
              )}
            </div>
            <p className="small muted" aria-live="polite">
              {load.rows.length} {load.rows.length === 1 ? "entry" : "entries"} · {counts.verified} verified ·{" "}
              {counts.unverified} not verified · {counts.failed} failed
            </p>
          </div>
          <ul className="item-list">
            {load.rows.map((r) => {
              const info = VERIFICATION_TEXT[verificationKey(r.verification)];
              const delivery = r.receipt?.deliveryStatus;
              return (
                <li key={r.releaseId} className={`item item-${r.verification.kind}`} data-release-id={r.releaseId.toLowerCase()}>
                  <div className="row item-head">
                    <strong>
                      Released to <Recipient address={r.grantee} />
                    </strong>
                    <span className="badges">
                      {r.demo && <span className="badge badge-demo">Demo data</span>}
                      <span className={`badge ${info.className}`}>{info.label}</span>
                    </span>
                  </div>
                  <dl className="kv small">
                    <dt>Purpose</dt>
                    <dd>{PURPOSE_LABEL[r.purpose as 1 | 2] ?? "Unknown"}</dd>
                    <dt>Time</dt>
                    <dd>{r.recordedAt === null ? "Not available" : formatEpoch(r.recordedAt)}</dd>
                    <dt>Versions</dt>
                    <dd>
                      {r.receipt?.details ? (
                        <>
                          {r.receipt.details.versionIds.length} record version(s)
                          {/* S8: which versions were released, by their opaque version ids (full id on hover). */}
                          <ul className="version-ids" aria-label="Released record version ids">
                            {r.receipt.details.versionIds.map((v) => (
                              <li key={v} className="mono" title={v}>{shortHex(v, 10, 8)}</li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        "Not available"
                      )}
                    </dd>
                    <dt>Result</dt>
                    <dd>
                      {delivery === "delivery-unconfirmed"
                        ? "Release attempted; delivery was not confirmed"
                        : delivery === "released"
                          ? "Released by the gateway"
                          : delivery === "not-sent"
                            ? "Release recorded; not sent yet"
                            : "Release recorded on chain"}
                    </dd>
                  </dl>
                  <p className="small muted">{(r.syntheticChain && SYNTHETIC_NOTE[verificationKey(r.verification)]) || info.note}</p>
                  <details className="tech">
                    <summary>Technical details</summary>
                    <dl className="kv small">
                      <dt>Release ID</dt>
                      <dd className="mono" title={r.releaseId}>{shortHex(r.releaseId, 12, 10)}</dd>
                      <dt>Receipt commitment</dt>
                      <dd className="mono" title={r.commitment}>{shortHex(r.commitment, 12, 10)}</dd>
                      {r.chain ? (
                        <>
                          <dt>Gateway</dt>
                          <dd className="mono" title={r.chain.gateway}>{shortHex(r.chain.gateway, 8, 6)}</dd>
                          <dt>Transaction</dt>
                          <dd className="mono" title={r.chain.txHash}>{shortHex(r.chain.txHash, 12, 10)} · block {r.chain.blockNumber}</dd>
                        </>
                      ) : r.syntheticChain ? (
                        <>
                          <dt>Chain event</dt>
                          <dd>Synthetic demo commitment (not read from any chain)</dd>
                        </>
                      ) : (
                        <>
                          <dt>Chain event</dt>
                          <dd>None found</dd>
                        </>
                      )}
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
