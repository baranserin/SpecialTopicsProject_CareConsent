/**
 * RecordRegistry writes signed by the patient's wallet. The gateway stores an encrypted version and
 * returns its opaque id and digest; only the owner can register it on chain (FR-08, S2, S11).
 */
import type { Address, Bytes32 } from "../types/models";
import { getBrowserProvider } from "../wallet/wallet";
import { getContract } from "./contracts";
import { chainNonce, runTransaction, type TxState } from "./transactions";

export interface VersionToRegister {
  versionId: Bytes32;
  ciphertextDigest: Bytes32;
  /** ZERO_BYTES32 for a first version; the corrected version's id for a correction. */
  replacesVersionId: Bytes32;
}

/** Signs and sends RecordRegistry.registerVersion through MetaMask, reporting every phase. */
export function registerVersion(v: VersionToRegister, owner: Address, onState: (s: TxState) => void): Promise<TxState> {
  return runTransaction(
    "Register record version",
    async () => {
      const signer = await getBrowserProvider().getSigner(owner);
      return getContract("RecordRegistry", signer).registerVersion(v.versionId, v.ciphertextDigest, v.replacesVersionId, await chainNonce(signer));
    },
    onState,
  );
}
