package com.careconsent.gateway.chain;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.datatypes.Type;
import org.web3j.crypto.Hash;
import org.web3j.utils.Numeric;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * {@code scopeCommitment = keccak256(abi.encode(patientAddress, sortedVersionIds))}
 * (contract-interface.md §3.1).
 *
 * <p>The version list must be non-empty and free of zero entries and duplicates; it is sorted strictly
 * ascending as unsigned 256-bit integers. This is the same rule as {@code computeScopeCommitment} in
 * the frontend's {@code models.ts}, so a grant the patient signs in the browser and the scope the
 * gateway checks produce the same 32 bytes. Shared test vectors keep the two in step.
 */
public final class ScopeCommitment {

	private ScopeCommitment() {
	}

	/**
	 * @throws ValidationFailedException if the patient is missing or the list is empty, contains
	 *         {@code bytes32(0)}, or contains a duplicate
	 */
	public static Bytes32 compute(EvmAddress patient, Collection<Bytes32> versionIds) {
		if (patient == null) {
			throw new ValidationFailedException("a scope commitment needs the patient address");
		}
		List<Bytes32> sorted = sortedVersionIds(versionIds);
		List<Type> values = List.of(AbiValues.address(patient), AbiValues.bytes32Array(sorted));
		byte[] encoded = Numeric.hexStringToByteArray(FunctionEncoder.encodeConstructor(values));
		return Bytes32.of(Hash.sha3(encoded));
	}

	/** Validates the list and returns it sorted strictly ascending (unsigned). */
	public static List<Bytes32> sortedVersionIds(Collection<Bytes32> versionIds) {
		if (versionIds == null || versionIds.isEmpty()) {
			throw new ValidationFailedException("a scope must name at least one record version");
		}
		List<Bytes32> sorted = new ArrayList<>(versionIds.size());
		for (Bytes32 id : versionIds) {
			if (id == null || id.isZero()) {
				throw new ValidationFailedException("a scope must not contain a zero version identifier");
			}
			sorted.add(id);
		}
		sorted.sort(null);
		for (int i = 1; i < sorted.size(); i++) {
			if (sorted.get(i).equals(sorted.get(i - 1))) {
				throw new ValidationFailedException("a scope must not name the same version twice");
			}
		}
		return List.copyOf(sorted);
	}
}
