/**
 * Scope registration (docs/backend-api.md, `POST /api/scopes`, IR-02).
 *
 * A grant on chain holds only `scopeCommitment = keccak256(abi.encode(patient, sortedVersionIds))`. The
 * gateway can release under that grant only when it holds the version list behind the commitment, sealed
 * under its key. The patient's browser therefore registers the list. It does so **before** asking the
 * wallet to sign: if registration fails, nothing has been signed and trying again is safe (the gateway
 * returns the same commitment for the same list and never changes a stored list). A grant can then never
 * exist on chain without its list at the gateway.
 */
import { computeScopeCommitment, type Address, type Bytes32 } from "../types/models";
import { AccessDeniedError, GatewayAuthError, ServiceUnavailableError, ValidationError, gatewayFetch } from "./gateway";

const BYTES32 = /^0x[0-9a-fA-F]{64}$/;

export interface RegisteredScope {
  scopeCommitment: Bytes32;
  versionIds: Bytes32[];
}

/** The gateway answered, but with a commitment other than the one the wallet would sign. Nothing is signed. */
export class ScopeMismatchError extends Error {
  constructor() {
    super("The gateway registered a different list than the one you selected, so nothing was signed. Try again; if it repeats, report it.");
    this.name = "ScopeMismatchError";
  }
}

export function parseRegisteredScope(body: unknown): RegisteredScope {
  const b = (body ?? {}) as Record<string, unknown>;
  const c = b.scopeCommitment;
  const ids = b.versionIds;
  if (typeof c !== "string" || !BYTES32.test(c) || !Array.isArray(ids) || !ids.every((v) => typeof v === "string" && BYTES32.test(v))) {
    throw new ServiceUnavailableError("The gateway sent an answer this page cannot read. Nothing was signed.");
  }
  return { scopeCommitment: c as Bytes32, versionIds: ids as Bytes32[] };
}

/**
 * Registers `versionIds` for the signed-in patient and checks that the gateway's commitment equals the
 * one computed here (and so the one the wallet will sign). Throws a typed gateway error, or
 * ScopeMismatchError, otherwise.
 */
export async function registerScope(patient: Address, versionIds: readonly Bytes32[]): Promise<RegisteredScope> {
  const expected = computeScopeCommitment(patient, versionIds);
  const scope = parseRegisteredScope(await gatewayFetch<unknown>("/api/scopes", { method: "POST", body: { versionIds: [...versionIds] } }));
  if (scope.scopeCommitment.toLowerCase() !== expected.toLowerCase()) throw new ScopeMismatchError();
  return scope;
}

/** Fixed, safe wording for a failed scope registration. Nothing has been signed at that point. */
export function scopeErrorMessage(e: unknown): string {
  if (e instanceof ScopeMismatchError) return e.message;
  if (e instanceof GatewayAuthError) return "Your gateway session ended. Sign in again, then share. Nothing was signed.";
  if (e instanceof AccessDeniedError) return "The gateway does not hold one of these versions for your account. Nothing was signed.";
  if (e instanceof ValidationError)
    return "One of these versions is not registered on the chain or was replaced by a correction. Refresh your records and select again. Nothing was signed.";
  return "The gateway could not register the list of versions, so nothing was signed. Try again when it is available.";
}
