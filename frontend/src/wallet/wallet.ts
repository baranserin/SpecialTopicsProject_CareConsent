/**
 * MetaMask connection and wallet-challenge sign-in (ethers v6).
 *
 * The spec requires "a short-lived wallet-signature challenge bound to the session and chain".
 * With `VITE_USE_MOCK=false` the gateway issues and verifies the challenge
 * (`createGatewayChallengeService`). The synthetic setup uses `createMockChallengeService`, which
 * checks it in the browser only: it proves the signing flow, but it is NOT a security check.
 * The wallet never shares a private key with the app.
 */
import {
  BrowserProvider,
  getAddress,
  isError,
  toQuantity,
  verifyMessage,
  type Eip1193Provider,
} from "ethers";
import {
  AccessDeniedError,
  GatewayAuthError,
  ServiceUnavailableError,
  ValidationError,
  gatewayFetch,
  hasGatewayToken,
  setGatewayToken,
} from "../api/gateway";
import { ANVIL_ACCOUNTS } from "../mocks/mockData";
import type { Address } from "../types/models";

// ---------------------------------------------------------------------------
// Injected provider
// ---------------------------------------------------------------------------

export interface InjectedProvider extends Eip1193Provider {
  isMetaMask?: boolean;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
}

declare global {
  interface Window {
    ethereum?: InjectedProvider;
  }
}

export function getInjectedProvider(): InjectedProvider | null {
  return typeof window !== "undefined" && window.ethereum ? window.ethereum : null;
}

function requireProvider(): InjectedProvider {
  const eth = getInjectedProvider();
  if (!eth) throw new WalletError("MetaMask was not detected in this browser.");
  return eth;
}

// ---------------------------------------------------------------------------
// Network
// ---------------------------------------------------------------------------

// `||` so that an empty value in .env.local falls back to the default instead of chain 0.
export const EXPECTED_CHAIN_ID = BigInt(import.meta.env.VITE_CHAIN_ID || "31337");
export const RPC_URL: string = import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545";
export const NETWORK_NAME = EXPECTED_CHAIN_ID === 31337n ? "Anvil (local)" : `Chain ${EXPECTED_CHAIN_ID}`;

export function isExpectedChain(chainId: bigint | null): boolean {
  return chainId === EXPECTED_CHAIN_ID;
}

export interface WalletState {
  address: Address | null;
  chainId: bigint | null;
  /** Every account this site may use (eth_accounts); MetaMask lists its selected account first. */
  accounts: Address[];
}

const toAddresses = (list: unknown): Address[] => (Array.isArray(list) ? list.map((a) => getAddress(String(a)) as Address) : []);

/** Reads the current account and chain without opening a MetaMask prompt. */
export async function readWalletState(): Promise<WalletState> {
  const eth = getInjectedProvider();
  if (!eth) return { address: null, chainId: null, accounts: [] };
  const accounts = toAddresses(await eth.request({ method: "eth_accounts" }));
  const chainHex = (await eth.request({ method: "eth_chainId" })) as string;
  return { address: accounts[0] ?? null, chainId: BigInt(chainHex), accounts };
}

/** Opens the MetaMask connection prompt. */
export async function connectWallet(): Promise<WalletState> {
  const eth = requireProvider();
  const accounts = toAddresses(await eth.request({ method: "eth_requestAccounts" }));
  if (!accounts[0]) throw new WalletError("No account was shared by MetaMask.");
  const chainHex = (await eth.request({ method: "eth_chainId" })) as string;
  return { address: accounts[0], chainId: BigInt(chainHex), accounts };
}

/**
 * Opens MetaMask's account picker for this site (wallet_requestPermissions), so the person can pick
 * a different account without disconnecting. MetaMask lists the permitted accounts "most recently used
 * first", so the first one is not necessarily the one just picked: with `prefer`, the first permitted
 * account that matches it is used instead.
 */
export async function chooseWalletAccount(prefer?: (account: Address) => boolean): Promise<WalletState> {
  const eth = requireProvider();
  await eth.request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] });
  const accounts = toAddresses(await eth.request({ method: "eth_accounts" }));
  if (!accounts[0]) throw new WalletError("No account was shared by MetaMask.");
  const chainHex = (await eth.request({ method: "eth_chainId" })) as string;
  return { address: (prefer && accounts.find(prefer)) || accounts[0], chainId: BigInt(chainHex), accounts };
}

/** Asks MetaMask to switch to the expected chain, adding the local Anvil network if needed. */
export async function switchToExpectedChain(): Promise<void> {
  const eth = requireProvider();
  const chainId = toQuantity(EXPECTED_CHAIN_ID);
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (e) {
    if (rpcErrorCode(e) !== 4902) throw e;
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId,
          chainName: NETWORK_NAME,
          rpcUrls: [RPC_URL],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        },
      ],
    });
  }
}

let cachedProvider: { eth: InjectedProvider; provider: BrowserProvider } | null = null;

/**
 * ethers provider over MetaMask's connection (reads and signing use the wallet's chain).
 * One instance is shared, so the chain id is detected once instead of on every read; it is dropped
 * whenever the wallet's account or chain changes (resetBrowserProvider).
 */
export function getBrowserProvider(): BrowserProvider {
  const eth = requireProvider();
  // cacheTimeout -1: a shared provider must not hand back a 250 ms-old "latest" block after a
  // transaction confirms; the chain id is still detected only once.
  if (!cachedProvider || cachedProvider.eth !== eth) cachedProvider = { eth, provider: new BrowserProvider(eth, undefined, { cacheTimeout: -1 }) };
  return cachedProvider.provider;
}

/** Forget the shared provider (after an account or chain change). */
export function resetBrowserProvider(): void {
  cachedProvider = null;
}

/**
 * Asks MetaMask to drop this site's account permission (supported by current MetaMask versions).
 * If the wallet does not support it, the caller still forgets the account locally.
 */
export async function disconnectWallet(): Promise<void> {
  const eth = getInjectedProvider();
  if (!eth) return;
  try {
    await eth.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
  } catch {
    // Older wallets: nothing to revoke remotely.
  }
}

// ---------------------------------------------------------------------------
// Roles (development mapping only)
// ---------------------------------------------------------------------------

export type Role = "patient" | "clinician" | "researcher" | "gateway" | "admin" | "unknown";

export const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  clinician: "Clinician",
  researcher: "Researcher",
  gateway: "Gateway signer",
  admin: "Contract admin",
  unknown: "Unknown role",
};

/**
 * Role hint from the Anvil account convention (docs/contract-interface.md §6).
 * Real roles will come from the gateway after sign-in; this is display only.
 */
export function devRoleFor(address: string | null): Role {
  if (!address) return "unknown";
  const a = address.toLowerCase();
  for (const [role, acct] of Object.entries(ANVIL_ACCOUNTS)) {
    if (acct.toLowerCase() === a) return role as Role;
  }
  return "unknown";
}

// ---------------------------------------------------------------------------
// Wallet challenge
// ---------------------------------------------------------------------------

export const CHALLENGE_TTL_SECONDS = 5 * 60;
export const SESSION_TTL_SECONDS = 30 * 60;

export interface WalletChallenge {
  message: string;
  address: Address;
  chainId: bigint;
  domain: string;
  nonce: string;
  issuedAt: Date;
  expiresAt: Date;
}

export interface WalletSession {
  address: Address;
  chainId: bigint;
  role: Role;
  signedInAt: Date;
  expiresAt: Date;
  /** "mock" = checked in the browser only; "gateway" = verified by the backend. */
  verifiedBy: "mock" | "gateway";
}

export interface ChallengeService {
  requestChallenge(address: Address, chainId: bigint): Promise<WalletChallenge>;
  verify(challenge: WalletChallenge, signature: string): Promise<WalletSession>;
}

/** EIP-4361 (Sign-In with Ethereum) style message, bound to domain, account, chain, nonce and expiry. */
export function buildChallengeMessage(c: Omit<WalletChallenge, "message">): string {
  return [
    `${c.domain} wants you to sign in with your Ethereum account:`,
    c.address,
    "",
    "Sign in to CareConsent. This signature only proves that you control this wallet. " +
      "It does not send a transaction, grant access or share any health data.",
    "",
    `URI: ${window.location.origin}`,
    "Version: 1",
    `Chain ID: ${c.chainId.toString()}`,
    `Nonce: ${c.nonce}`,
    `Issued At: ${c.issuedAt.toISOString()}`,
    `Expiration Time: ${c.expiresAt.toISOString()}`,
  ].join("\n");
}

function randomNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Browser-side stand-in for the gateway's challenge endpoints. Nonces are single-use. */
export function createMockChallengeService(): ChallengeService {
  const issued = new Map<string, WalletChallenge>();
  return {
    async requestChallenge(address, chainId) {
      const issuedAt = new Date();
      const base = {
        address,
        chainId,
        domain: window.location.host,
        nonce: randomNonce(),
        issuedAt,
        expiresAt: new Date(issuedAt.getTime() + CHALLENGE_TTL_SECONDS * 1000),
      };
      const challenge = { ...base, message: buildChallengeMessage(base) };
      issued.set(challenge.nonce, challenge);
      return challenge;
    },
    async verify(challenge, signature) {
      const known = issued.get(challenge.nonce);
      issued.delete(challenge.nonce); // single use, even when verification fails
      if (!known || known.message !== challenge.message) {
        throw new WalletError("Sign-in challenge is unknown or was already used. Please try again.");
      }
      if (Date.now() >= known.expiresAt.getTime()) {
        throw new WalletError("Sign-in challenge expired. Please try again.");
      }
      if (known.domain !== window.location.host) {
        throw new WalletError("Sign-in challenge was issued for a different site.");
      }
      const current = await readWalletState();
      if (current.chainId !== known.chainId || !isExpectedChain(current.chainId)) {
        throw new WalletError("The network changed during sign-in. Please try again.");
      }
      // The signing account must still be one this site may use. It need not be MetaMask's selected
      // account: with several accounts connected, the person picks one here and signs with it.
      if (!current.accounts.some((a) => a.toLowerCase() === known.address.toLowerCase())) {
        throw new WalletError("The MetaMask account changed during sign-in. Please try again.");
      }
      const recovered = verifyMessage(known.message, signature);
      if (recovered.toLowerCase() !== known.address.toLowerCase()) {
        throw new WalletError("The signature does not match the connected account.");
      }
      const signedInAt = new Date();
      return {
        address: known.address,
        chainId: known.chainId,
        role: devRoleFor(known.address),
        signedInAt,
        expiresAt: new Date(signedInAt.getTime() + SESSION_TTL_SECONDS * 1000),
        verifiedBy: "mock",
      };
    },
  };
}

const ROLES: Role[] = ["patient", "clinician", "researcher"];

/** Text for a failed gateway sign-in. Never the server's own text. */
function gatewaySignInError(e: unknown): WalletError {
  if (e instanceof WalletError) return e;
  if (e instanceof AccessDeniedError) return new WalletError("This wallet has no CareConsent role on the gateway, so it cannot sign in.");
  if (e instanceof GatewayAuthError) return new WalletError("The gateway did not accept this sign-in (expired, already used or signed by another account). Please try again.");
  if (e instanceof ValidationError) return new WalletError("The gateway refused this sign-in request. Check the network (Anvil, chain 31337) and try again.");
  // An unexpected status means the gateway answered but failed; no status (or 503) means it could not be reached.
  if (e instanceof ServiceUnavailableError && e.status === undefined) return new WalletError("The gateway is not reachable, so you cannot sign in. Check that it is running, then try again.");
  return new WalletError("The gateway could not complete the sign-in. Please try again.");
}

/**
 * Text for a failed challenge request. The challenge is public on a gateway that offers wallet
 * sign-in, so a 401 there (its security filter refusing an unknown path), 404 or 405 means this
 * gateway has no sign-in API yet (for example main's backend before gateway_api). Nothing was signed.
 * A real rejection (expired or reused challenge, another signer, no role) comes from /verify and keeps
 * its own wording; an unreachable gateway stays "not reachable".
 */
function challengeError(e: unknown): WalletError {
  const missing =
    e instanceof GatewayAuthError || (e instanceof ServiceUnavailableError && (e.status === 404 || e.status === 405));
  if (missing) return new WalletError("This gateway does not offer wallet sign-in yet, so you cannot sign in here. Nothing was signed.");
  return gatewaySignInError(e);
}

/**
 * The gateway's wallet challenge (docs/backend-api.md §Wallet sign-in, FR-02, NFR-03). The gateway
 * issues the nonce and checks signature, nonce, expiry, origin, chain and role; the browser only
 * checks that the challenge names the right account, site and chain before asking MetaMask to sign.
 * `challengeToken` is kept in memory next to its nonce and sent back to /verify (never signed, never stored).
 */
export function createGatewayChallengeService(): ChallengeService {
  const tokens = new Map<string, string>();
  return {
    async requestChallenge(address, chainId) {
      let r: Record<string, unknown>;
      try {
        r = await gatewayFetch<Record<string, unknown>>("/api/auth/challenge", {
          method: "POST",
          auth: false,
          body: { address, chainId: Number(chainId) },
        });
      } catch (e) {
        throw challengeError(e);
      }
      const host = window.location.host;
      const ok =
        typeof r?.message === "string" &&
        typeof r.nonce === "string" &&
        typeof r.challengeToken === "string" &&
        typeof r.address === "string" &&
        r.address.toLowerCase() === address.toLowerCase() &&
        r.domain === host &&
        Number(r.chainId) === Number(chainId) &&
        r.message.startsWith(`${host} wants you to sign in with your Ethereum account:\n${r.address}\n`) &&
        r.message.includes(`\nChain ID: ${chainId.toString()}\n`) &&
        r.message.includes(`\nNonce: ${r.nonce}\n`);
      if (!ok) throw new WalletError("The gateway's sign-in challenge does not match this site, account or network, so it was not signed.");
      tokens.set(r.nonce as string, r.challengeToken as string);
      return {
        message: r.message as string,
        address,
        chainId,
        domain: r.domain as string,
        nonce: r.nonce as string,
        issuedAt: new Date(String(r.issuedAt)),
        expiresAt: new Date(String(r.expiresAt)),
      };
    },
    async verify(challenge, signature) {
      const challengeToken = tokens.get(challenge.nonce);
      tokens.delete(challenge.nonce); // single use, like the nonce on the gateway
      if (!challengeToken) throw new WalletError("Sign-in challenge is unknown or was already used. Please try again.");
      let r: Record<string, unknown>;
      try {
        r = await gatewayFetch<Record<string, unknown>>("/api/auth/verify", {
          method: "POST",
          auth: false,
          body: { nonce: challenge.nonce, message: challenge.message, signature, challengeToken },
        });
      } catch (e) {
        throw gatewaySignInError(e);
      }
      const role = r?.role as Role;
      if (
        typeof r?.token !== "string" ||
        !ROLES.includes(role) ||
        typeof r.address !== "string" ||
        r.address.toLowerCase() !== challenge.address.toLowerCase() ||
        Number(r.chainId) !== Number(challenge.chainId)
      ) {
        throw new WalletError("The gateway's sign-in answer does not match this account or network.");
      }
      setGatewayToken(r.token);
      return {
        address: challenge.address,
        chainId: challenge.chainId,
        role,
        signedInAt: new Date(String(r.signedInAt)),
        expiresAt: new Date(String(r.expiresAt)),
        verifiedBy: "gateway",
      };
    },
  };
}

/** Ends the gateway session (best effort) and forgets the token at once. */
export async function gatewayLogout(): Promise<void> {
  if (!hasGatewayToken()) return;
  const done = gatewayFetch<null>("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  setGatewayToken(null);
  await done;
}

/** Full sign-in: request challenge → MetaMask personal_sign → verify. */
export async function signInWithWallet(
  service: ChallengeService,
  address: Address,
  chainId: bigint,
): Promise<WalletSession> {
  if (!isExpectedChain(chainId)) {
    throw new WalletError(`Switch MetaMask to ${NETWORK_NAME} (chain ${EXPECTED_CHAIN_ID}) before signing in.`);
  }
  const signer = await getBrowserProvider().getSigner(address);
  const challenge = await service.requestChallenge(address, chainId);
  const signature = await signer.signMessage(challenge.message);
  return service.verify(challenge, signature);
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class WalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalletError";
  }
}

function rpcErrorCode(e: unknown): number | undefined {
  if (typeof e !== "object" || e === null) return undefined;
  const direct = (e as { code?: unknown }).code;
  if (typeof direct === "number") return direct;
  const nested = (e as { error?: { code?: unknown } }).error?.code;
  return typeof nested === "number" ? nested : undefined;
}

/** User-facing text for wallet errors. */
export function describeWalletError(e: unknown): string {
  if (e instanceof WalletError) return e.message;
  if (isError(e, "ACTION_REJECTED") || rpcErrorCode(e) === 4001) {
    return "The request was rejected in MetaMask.";
  }
  if (rpcErrorCode(e) === -32002) {
    return "A MetaMask request is already open. Open MetaMask to continue.";
  }
  return "MetaMask could not complete the request. Check MetaMask and try again.";
}
