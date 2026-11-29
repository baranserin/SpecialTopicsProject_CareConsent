import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { MOCK_PATIENT } from "../mocks/mockData";
import { NETWORK_NAME } from "../wallet/wallet";
import type { Address } from "../types/models";
import { useSession } from "./session";

/**
 * "live": a signed-in wallet session; reads come from the chain and transactions go through MetaMask.
 * "demo": synthetic data only. It never touches the wallet, the chain or a gateway, and its role is
 *         not an authorisation: nothing in demo mode can send or sign anything.
 */
export type Mode = "live" | "demo";

interface WorkspaceValue {
  mode: Mode;
  /** URL prefix of the patient workspace, e.g. "/patient" or "/demo/patient". */
  base: string;
  patient: Address;
  /** True when reads and transactions go to the real local chain. */
  live: boolean;
  /** Why signing is impossible right now (demo, wrong network, ...); null when it is possible. */
  signBlock: string | null;
  /** Bumped when a grant is created, so lists that show grants reload. */
  grantsVersion: number;
  bumpGrants: () => void;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function WorkspaceProvider({ mode, children }: { mode: Mode; children: ReactNode }) {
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
      base: mode === "demo" ? "/demo/patient" : "/patient",
      patient: MOCK_PATIENT.address,
      live,
      signBlock,
      grantsVersion,
      bumpGrants,
    };
  }, [mode, wallet.onExpectedChain, wallet.session, grantsVersion, bumpGrants]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceValue {
  const v = useContext(WorkspaceContext);
  if (!v) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return v;
}