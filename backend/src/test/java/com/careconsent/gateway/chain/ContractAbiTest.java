package com.careconsent.gateway.chain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigInteger;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Bool;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.generated.Uint64;

import com.careconsent.gateway.ids.Bytes32;

/**
 * The ABIs are read from contracts/abi. Expected selectors and encodings were produced independently
 * with Foundry's {@code cast sig} / {@code cast abi-encode}.
 */
class ContractAbiTest {

	private final ContractAbi registry = ContractAbi.load("RecordRegistry");

	private final ContractAbi consent = ContractAbi.load("ConsentManager");

	private final ContractAbi settlement = ContractAbi.load("ResearchSettlement");

	@Test
	void readsFunctionSignaturesAndSelectorsFromTheContractsModule() {
		ContractAbi.AbiFunction recordRelease = consent.function("recordRelease");
		assertThat(recordRelease.signature()).isEqualTo("recordRelease(bytes32,bytes32,address,uint8,bytes32,bytes32)");
		assertThat(recordRelease.selector()).isEqualTo("0xb66727cc");
		assertThat(recordRelease.view()).isFalse();

		ContractAbi.AbiFunction getVersion = registry.function("getVersion");
		assertThat(getVersion.selector()).isEqualTo("0x9aaf9f08");
		assertThat(getVersion.view()).isTrue();
		assertThat(getVersion.outputTypes()).containsExactly("address", "bytes32", "bytes32", "uint64", "bool");
		assertThat(settlement.function("settleResearch").inputTypes()).containsExactly("bytes32", "bytes32");
	}

	@Test
	void readsCustomErrorSelectors() {
		assertThat(consent.errors()).anySatisfy(e -> {
			assertThat(e.name()).isEqualTo("GrantIsRevoked");
			assertThat(e.selector()).isEqualTo("0x27633625");
		});
		assertThat(registry.errors()).anySatisfy(e -> assertThat(e.selector()).isEqualTo("0xc65aa29c"));
		assertThat(settlement.errors()).anySatisfy(e -> assertThat(e.selector()).isEqualTo("0x10f15959"));
	}

	@Test
	void encodesOnlyArgumentsOfTheDeclaredTypes() {
		Bytes32 id = Bytes32.fromHex("0x" + "11".repeat(32));
		String data = registry.encode("getVersion", List.of(AbiValues.bytes32(id)));
		assertThat(data).isEqualTo("0x9aaf9f08" + "11".repeat(32));

		assertThatThrownBy(() -> registry.encode("getVersion", List.of(new Uint64(1))))
				.isInstanceOf(IllegalArgumentException.class).hasMessageContaining("must be bytes32");
		assertThatThrownBy(() -> registry.encode("getVersion", List.of()))
				.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void decodesAStaticStructAsItsFields() {
		// cast abi-encode "f(address,bytes32,bytes32,uint64,bool)" 0x3C44…93BC 0x11…11 0x00…00 1767225600 true
		String encoded = "0x0000000000000000000000003c44cdddb6a900fa2b585dd299e03d12fa4293bc"
				+ "11".repeat(32) + "00".repeat(32)
				+ "000000000000000000000000000000000000000000000000000000006955b900"
				+ "0000000000000000000000000000000000000000000000000000000000000001";
		List<Type> fields = registry.decode("getVersion", encoded);
		assertThat(((Address) fields.get(0)).getValue()).isEqualTo("0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc");
		assertThat(((Uint64) fields.get(3)).getValue()).isEqualTo(BigInteger.valueOf(1767225600L));
		assertThat(((Bool) fields.get(4)).getValue()).isTrue();
	}

	@Test
	void emptyReturnDataMeansNoContractAndFailsClosed() {
		assertThatThrownBy(() -> registry.decode("versionExists", "0x"))
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("deployed");
	}

	@Test
	void refusesAnAbiThatNoLongerMatchesTheAdapter() {
		assertThatThrownBy(() -> registry.require("getVersion", List.of("bytes32"), List.of("address")))
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("getVersion");
		assertThatThrownBy(() -> registry.function("deleteEverything"))
				.isInstanceOf(IllegalStateException.class);
	}

	@Test
	void rejectsStructsWithDynamicFields() {
		String abi = """
				[{"type":"function","name":"f","stateMutability":"view","inputs":[],
				  "outputs":[{"name":"","type":"tuple","components":[{"name":"s","type":"string"}]}]}]
				""";
		ContractAbi parsed = ContractAbi.parse("Test", abi);
		assertThat(parsed.function("f").decodable()).isFalse();
		assertThatThrownBy(() -> parsed.require("f", List.of(), List.of("string"))).isInstanceOf(IllegalStateException.class);
	}

	@Test
	void decodesRevertDataIntoTheCustomErrorName() {
		RevertDecoder decoder = new RevertDecoder(registry, consent, settlement);
		// cast calldata "GrantNotFound(bytes32)" 0x00…aa
		assertThat(decoder.errorName("0x90750d19" + "00".repeat(31) + "aa", null)).isEqualTo("GrantNotFound");
		assertThat(decoder.errorName(null, "execution reverted: custom error 0x27633625: …")).isEqualTo("GrantIsRevoked");
		assertThat(decoder.errorName("0x08c379a0", null)).isEqualTo("Error");
		assertThat(decoder.errorName("0xdeadbeef", null)).isEqualTo("unknown");
		assertThat(decoder.errorName(null, "execution reverted")).isEqualTo("unknown");
	}
}
