import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { MOCK_PATIENT } from "../mocks/mockData";
import { NETWORK_NAME } from "../wallet/wallet";
import type { Address } from "../types/models";
import type { WorkspaceRole } from "./nav";
import { useSession } from "./session";

/**
 * "live": a signed-in wallet session; reads come from the chain and transactions go through MetaMask.
 * "demo": synthetic data only. It never touches the wallet, the chain or a gateway, and its role is
 *         not an authorisation: nothing in demo mode can send or sign anything.
 */
export type Mode = "live" | "demo";

interface WorkspaceValue {
  mode: Mode;
  /** Whose workspace this is. The demo only exists for the patient. */
  role: WorkspaceRole;
  /** URL prefix of the workspace, e.g. "/patient", "/clinician" or "/demo/patient". */
  base: string;
  /** The synthetic patient P01 whose records the patient pages show. */
  patient: Address;
  /** The signed-in wallet address (null in the demo or when signed out). */
  account: Address | null;
  /** True when reads and transactions go to the real local chain. */
  live: boolean;
  /** Why signing is impossible right now (demo, wrong network, ...); null when it is possible. */
  signBlock: string | null;
  /** Bumped when a grant is created, so lists that show grants reload. */
  grantsVersion: number;
  bumpGrants: () => void;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function WorkspaceProvider({ mode, role = "patient", children }: { mode: Mode; role?: WorkspaceRole; children: ReactNode }) {
  const { wallet } = useSession();
  const [grantsVersion, setGrantsVersion] = useState(0);
  const bumpGrants = useCallback(() => setGrantsVersion((v) => v + 1), []);

  const value = useMemo<WorkspaceValue>(() => {
    const live = mode === "live" && wallet.onExpectedChain && wallet.session !== null;
    const signBlock =
      mode === "demo"
        ? "This is the demo with synthetic data. It cannot sign or send anything. Sign in with MetaMask to share for real."
        : wallet.session === null
          ? "Your wallet is not signed in. Sign in to continue."
          : !wallet.onExpectedChain
            ? `MetaMask is on the wrong network. Switch to ${NETWORK_NAME} to continue.`
            : null;
    return {
      mode,
      role,
      base: mode === "demo" ? `/demo/${role}` : `/${role}`,
      // The signed-in wallet in the live workspace (its scope commitments and grants); P01 in the demo.
      patient: mode === "live" && wallet.session ? wallet.session.address : MOCK_PATIENT.address,
      account: mode === "demo" ? null : ((wallet.session?.address as Address | undefined) ?? null),
      live,
      signBlock,
      grantsVersion,
      bumpGrants,
    };
  }, [mode, role, wallet.onExpectedChain, wallet.session, grantsVersion, bumpGrants]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceValue {
  const v = useContext(WorkspaceContext);
  if (!v) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return v;
}