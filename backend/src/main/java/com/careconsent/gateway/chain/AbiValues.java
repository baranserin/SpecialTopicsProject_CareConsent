package com.careconsent.gateway.chain;

import java.util.List;

import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.DynamicArray;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.abi.datatypes.generated.Uint8;

import com.careconsent.gateway.ids.EvmAddress;

/** Converts the gateway's own value types into web3j ABI values. */
final class AbiValues {

	private AbiValues() {
	}

	static Bytes32 bytes32(com.careconsent.gateway.ids.Bytes32 value) {
		return new Bytes32(value.toBytes());
	}

	static Address address(EvmAddress value) {
		return new Address(value.value());
	}

	static Uint8 purpose(Purpose purpose) {
		return new Uint8(purpose.code());
	}

	static DynamicArray<Bytes32> bytes32Array(List<com.careconsent.gateway.ids.Bytes32> values) {
		return new DynamicArray<>(Bytes32.class, values.stream().map(AbiValues::bytes32).toList());
	}
}
