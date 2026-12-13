import { clearGrantMemory } from "../chain/grantMemory";
import { clearAllTermsDrafts } from "../api/termsDraft";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAddress } from "ethers";
import { onGatewaySessionExpired } from "../api/gateway";
import { USE_MOCK } from "../api/records";
import type { Address } from "../types/models";
import {
  connectWallet,
  createMockChallengeService,
  describeWalletError,
  devRoleFor,
  chooseWalletAccount,
  resetBrowserProvider,
  disconnectWallet,
  createGatewayChallengeService,
  gatewayLogout,
  getInjectedProvider,
  isExpectedChain,
  readWalletState,
  signInWithWallet,
  switchToExpectedChain,
  WalletError,
  type Role,
  type WalletSession,
} from "./wallet";

export type WalletBusy = "connecting" | "choosing" | "switching" | "signing" | null;

export interface UseWallet {
  hasProvider: boolean;
  /** The account the app signs with: MetaMask's selected one, or another permitted one chosen here. */
  address: Address | null;
  /** All accounts this site may use (MetaMask's permission). */
  accounts: Address[];
  chainId: bigint | null;
  onExpectedChain: boolean;
  role: Role;
  session: WalletSession | null;
  busy: WalletBusy;
  error: string | null;
  connect: () => Promise<void>;
  /**
   * Opens MetaMask's account picker to share a different account (ends any session). With `role`,
   * a permitted account for that role is used afterwards, whatever order MetaMask lists them in.
   */
  chooseAccount: (role?: Role) => Promise<void>;
  switchNetwork: () => Promise<void>;
  /**
   * Signs the challenge. With `account` (one the site is already permitted to use) the app first
   * switches to it, so choosing a role and signing is one step; the signature must still recover to it.
   */
  signIn: (account?: Address) => Promise<void>;
  signOut: () => void;
  /** Forgets the account locally and asks MetaMask to revoke this site's permission. */
  disconnect: () => Promise<void>;
  clearError: () => void;
}

/**
 * @param enabled When false (the synthetic demo) the hook makes no wallet request and registers no
 *                wallet listener, so the demo cannot touch the wallet in any way.
 */
export function useWallet(enabled = true): UseWallet {
  const hasProvider = getInjectedProvider() !== null;
  const [address, setAddress] = useState<Address | null>(null);
  const [accounts, setAccounts] = useState<Address[]>([]);
  const [chainId, setChainId] = useState<bigint | null>(null);
  const [session, setSession] = useState<WalletSession | null>(null);
  const [busy, setBusy] = useState<WalletBusy>(null);
  const [error, setError] = useState<string | null>(null);
  const service = useRef(USE_MOCK ? createMockChallengeService() : createGatewayChallengeService());
  // Latest account/chain, so a sign-in that finishes after a MetaMask change is discarded.
  const latest = useRef<{ address: Address | null; chainId: bigint | null }>({ address: null, chainId: null });
  latest.current = { address, chainId };
  const sessionRef = useRef<WalletSession | null>(null);
  /** Bumped by every newer wallet update (connect, account picker, MetaMask events), so a slower, older read is ignored. */
  const walletSeq = useRef(0);
  sessionRef.current = session;

  // Restore an existing connection (no prompt) and follow MetaMask account/chain changes.
  // A session is bound to one account and chain, so any change ends it.
  useEffect(() => {
    const eth = getInjectedProvider();
    if (!enabled || !eth) return;
    // The first read can answer after the person already connected (or MetaMask reported a change);
    // its older answer ("no account") must not undo that, so it applies only if nothing changed since.
    const seq = ++walletSeq.current;
    readWalletState()
      .then((s) => {
        if (seq !== walletSeq.current) return;
        setAddress(s.address);
        setAccounts(s.accounts);
        setChainId(s.chainId);
      })
      .catch(() => undefined);

    const onAccounts = (...args: unknown[]) => {
      walletSeq.current++;
      resetBrowserProvider();
      const list = ((args[0] as string[] | undefined) ?? []).map((a) => getAddress(a) as Address);
      setAccounts(list);
      // MetaMask also emits accountsChanged when it only reorders the permitted accounts ("most
      // recently used first"). A signed-in session stays while its account is still permitted;
      // when that account is no longer permitted the session ends. Before sign-in the page follows
      // the account MetaMask lists first.
      const signedIn = sessionRef.current?.address.toLowerCase();
      if (signedIn && list.some((a) => a.toLowerCase() === signedIn)) return;
      setAddress(list[0] ?? null);
      setSession(null);
    };
    const onChain = (...args: unknown[]) => {
      walletSeq.current++;
      resetBrowserProvider();
      setChainId(BigInt(args[0] as string));
      setSession(null);
    };
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
    };
  }, [enabled]);

  // A gateway session ends with the UI session: account or network change, sign-out, expiry. The
  // gateway cannot see wallet changes itself, so the browser logs out (TC-AUTH-001 step 3).
  // A researcher's unsent terms draft ends with a signed-in session too, but not on the first render of
  // a reload (no session yet), so a failed send can still be repeated after signing in again.
  const hadSession = useRef(false);
  useEffect(() => {
    if (!session) {
      void gatewayLogout();
      clearGrantMemory();
      if (hadSession.current) clearAllTermsDrafts();
    }
    hadSession.current = session !== null;
  }, [session]);

  // The gateway refused the token (expired, restarted, logged out elsewhere): end the session here too.
  useEffect(() => onGatewaySessionExpired(() => setSession(null)), []);

  // End the session when it expires.
  useEffect(() => {
    if (!session) return;
    const ms = session.expiresAt.getTime() - Date.now();
    const t = window.setTimeout(() => setSession(null), Math.max(0, ms));
    return () => window.clearTimeout(t);
  }, [session]);

  const run = useCallback(async (kind: Exclude<WalletBusy, null>, fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(describeWalletError(e));
    } finally {
      setBusy(null);
    }
  }, []);

  const connect = useCallback(
    () =>
      run("connecting", async () => {
        const s = await connectWallet();
        walletSeq.current++;
        resetBrowserProvider();
        setAddress(s.address);
        setAccounts(s.accounts);
        setChainId(s.chainId);
      }),
    [run],
  );

  const chooseAccount = useCallback(
    (wanted?: Role) =>
      run("choosing", async () => {
        setSession(null);
        const s = await chooseWalletAccount(wanted ? (a) => devRoleFor(a) === wanted : undefined);
        walletSeq.current++;
        resetBrowserProvider();
        setAddress(s.address);
        setAccounts(s.accounts);
        setChainId(s.chainId);
      }),
    [run],
  );

  const switchNetwork = useCallback(
    () =>
      run("switching", async () => {
        await switchToExpectedChain();
        resetBrowserProvider();
        const s = await readWalletState();
        setChainId(s.chainId);
      }),
    [run],
  );

  const signIn = useCallback(
    (account?: Address) =>
      run("signing", async () => {
        let signer = address;
        if (account && account.toLowerCase() !== address?.toLowerCase()) {
          if (!accounts.some((a) => a.toLowerCase() === account.toLowerCase())) throw new WalletError("That account is not connected to this site in MetaMask.");
          resetBrowserProvider();
          setSession(null);
          setAddress(account);
          latest.current = { address: account, chainId };
          signer = account;
        }
        if (!signer || chainId === null) throw new WalletError("Connect MetaMask before signing in.");
        const result = await signInWithWallet(service.current, signer, chainId);
        const now = latest.current;
        if (now.address?.toLowerCase() !== result.address.toLowerCase() || now.chainId !== result.chainId) {
          // The gateway has already issued a session for the old account (its answer can arrive after the
          // change, IR-05). It is not used here, so end it on the gateway too and forget its token.
          await gatewayLogout();
          throw new WalletError("The MetaMask account or network changed during sign-in. Please try again.");
        }
        setSession(result);
      }),
    [run, address, accounts, chainId],
  );

  const signOut = useCallback(() => setSession(null), []);

  const disconnect = useCallback(async () => {
    setSession(null);
    setAddress(null);
    setAccounts([]);
    setError(null);
    resetBrowserProvider();
    await disconnectWallet();
  }, []);
  const clearError = useCallback(() => setError(null), []);

  const role = useMemo(() => devRoleFor(address), [address]);

  return {
    hasProvider,
    address,
    accounts,
    chainId,
    onExpectedChain: isExpectedChain(chainId),
    role,
    session,
    busy,
    error,
    connect,
    chooseAccount,
    switchNetwork,
    signIn,
    signOut,
    disconnect,
    clearError,
  };
}
