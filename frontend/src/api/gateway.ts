/**
 * HTTP client for the CareConsent gateway (backend/, docs/backend-api.md).
 *
 * - The session token lives in memory only (never localStorage or sessionStorage), so a reload or
 *   a new tab needs a new wallet signature.
 * - Every failure becomes a typed error with a fixed, safe message. Server text is never shown as-is
 *   except the field-level import errors, which name a rule and a field and never contain clinical data.
 * - Nothing here invents an answer: when the gateway cannot answer, the caller gets an error.
 */

// `||` so that an empty value in .env.local falls back to the default.
export const GATEWAY_URL: string = (import.meta.env.VITE_GATEWAY_URL || "http://localhost:8080").replace(/\/+$/, "");

/** How long one request may take before it counts as "unavailable". */
const REQUEST_TIMEOUT_MS = 20_000;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** A dependency (gateway, IPFS, key service, database, chain) cannot answer. Not the same as "empty". */
export class ServiceUnavailableError extends Error {
  constructor(
    message = "The record service is unavailable.",
    /** The HTTP status when the gateway answered with an unexpected one (e.g. 404); none when it was not reachable. */
    public readonly status?: number,
  ) {
    super(message);
    this.name = "ServiceUnavailableError";
  }
}

/**
 * The gateway has no endpoint for this feature yet. Not an outage and not an empty answer: the page
 * says the feature is not available and keeps its action disabled. No request is sent.
 */
export class NotOfferedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotOfferedError";
  }
}

/** No session, or the session expired or was ended (HTTP 401). The person has to sign in again. */
export class GatewayAuthError extends Error {
  constructor(message = "Your gateway session ended. Sign in again with your wallet.") {
    super(message);
    this.name = "GatewayAuthError";
  }
}

/** Signed in, but this role or wallet may not do this (HTTP 403). */
export class AccessDeniedError extends Error {
  constructor(message = "The gateway refused this request for your account.") {
    super(message);
    this.name = "AccessDeniedError";
  }
}

/** Stored data failed an integrity check; nothing was released (HTTP 409). */
export class IntegrityError extends Error {
  constructor(message = "Stored data failed its integrity check, so nothing was released.") {
    super(message);
    this.name = "IntegrityError";
  }
}

export interface FieldError {
  /** R01…R13, or SHACL. */
  rule: string;
  field: string;
  message: string;
}

/** Missing or malformed input (HTTP 422). `errors` lists rule/field problems of a rejected import. */
export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly errors: FieldError[] = [],
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

// ---------------------------------------------------------------------------
// Session token (memory only)
// ---------------------------------------------------------------------------

let token: string | null = null;
type Listener = () => void;
const expiredListeners = new Set<Listener>();

export function setGatewayToken(value: string | null): void {
  token = value;
}

export function hasGatewayToken(): boolean {
  return token !== null;
}

/** Called when the gateway answers 401 to a signed-in request: the session must end in the UI too. */
export function onGatewaySessionExpired(fn: Listener): () => void {
  expiredListeners.add(fn);
  return () => {
    expiredListeners.delete(fn);
  };
}

/**
 * Whether the last request reached the gateway at all (any HTTP answer) or failed to connect. The header
 * uses it so a valid session is never shown as a working connection while the gateway is down.
 */
let reachable: boolean | null = null;
const reachListeners = new Set<Listener>();
function setReachable(v: boolean): void {
  if (reachable === v) return;
  reachable = v;
  reachListeners.forEach((f) => f());
}
export function gatewayReachable(): boolean | null {
  return reachable;
}
export function onGatewayReachability(fn: Listener): () => void {
  reachListeners.add(fn);
  return () => {
    reachListeners.delete(fn);
  };
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

interface ErrorBody {
  code?: string;
  message?: string;
  errors?: unknown;
}

function asFieldErrors(v: unknown): FieldError[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((e): e is Record<string, unknown> => typeof e === "object" && e !== null)
    .map((e) => ({ rule: String(e.rule ?? ""), field: String(e.field ?? ""), message: String(e.message ?? "") }))
    .slice(0, 100);
}

export interface GatewayRequest {
  method?: "GET" | "POST";
  body?: unknown;
  /** Send the session token (default true). */
  auth?: boolean;
  signal?: AbortSignal;
}

/** Sends one request and returns the parsed JSON body (or null for 204). Throws a typed error otherwise. */
export async function gatewayFetch<T>(path: string, opts: GatewayRequest = {}): Promise<T> {
  const { method = "GET", body, auth = true } = opts;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    if (!token) throw new GatewayAuthError("Sign in with your wallet to use the gateway.");
    headers.Authorization = `Bearer ${token}`;
  }
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS);
  opts.signal?.addEventListener("abort", () => timeout.abort());
  let res: Response;
  try {
    res = await fetch(`${GATEWAY_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeout.signal,
      credentials: "omit",
    });
  } catch {
    setReachable(false);
    throw new ServiceUnavailableError("The gateway is not reachable. Check that it is running, then try again.");
  } finally {
    clearTimeout(timer);
  }
  setReachable(true);
  if (res.status === 204) return null as T;
  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = null;
  }
  if (res.ok) return parsed as T;

  const err = (parsed ?? {}) as ErrorBody;
  switch (res.status) {
    case 401:
      if (auth && token) {
        token = null;
        expiredListeners.forEach((f) => f());
      }
      throw new GatewayAuthError();
    case 403:
      throw new AccessDeniedError();
    case 409:
      throw new IntegrityError();
    case 422:
      throw new ValidationError("The gateway did not accept this input.", asFieldErrors(err.errors));
    case 503:
      throw new ServiceUnavailableError("A service the gateway depends on is unavailable. Nothing was stored or released. Try again later.");
    default:
      throw new ServiceUnavailableError("The gateway could not complete the request. Try again later.", res.status);
  }
}
