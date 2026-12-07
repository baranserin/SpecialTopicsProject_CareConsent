package com.careconsent.gateway.access;

import java.util.ArrayList;
import java.util.List;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/** Parses identifiers from request bodies and paths into 422 {@code VALIDATION_FAILED} on bad input. */
final class WireIds {

	private WireIds() {
	}

	static Bytes32 bytes32(String field, String value) {
		try {
			return Bytes32.fromHex(value).requireNonZero();
		}
		catch (IllegalArgumentException | NullPointerException ex) {
			throw new ValidationFailedException(field + " must be 0x followed by 64 hex digits, not zero");
		}
	}

	static List<Bytes32> bytes32List(String field, List<String> values) {
		if (values == null || values.isEmpty()) {
			throw new ValidationFailedException(field + " must name at least one record version");
		}
		List<Bytes32> out = new ArrayList<>(values.size());
		for (String value : values) {
			out.add(bytes32(field, value));
		}
		return out;
	}

	static EvmAddress address(String field, String value) {
		try {
			return EvmAddress.of(value);
		}
		catch (IllegalArgumentException | NullPointerException ex) {
			throw new ValidationFailedException(field + " must be a 0x-prefixed, non-zero account address");
		}
	}
}
