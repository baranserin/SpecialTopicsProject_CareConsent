package com.careconsent.gateway.storage;

import static com.careconsent.gateway.chain.AnvilTestChain.CLINICIAN;
import static com.careconsent.gateway.chain.AnvilTestChain.PATIENT;
import static com.careconsent.gateway.chain.AnvilTestChain.PATIENT_KEY;
import static com.careconsent.gateway.chain.AnvilTestChain.randomId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.chain.AnvilTestChain;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.manifest.StorageManifestEntry;

/**
 * The storage pipeline with the real chain adapter on Anvil (IPFS is faked): a version loads only after
 * the patient registered it, and nothing secret ever reaches the chain. Off by default; run with
 * {@code ./mvnw test -Dgroups=chain -DexcludedGroups=} after {@code scripts/chain/deploy-local.sh}.
 *
 * <p>Privacy check (NFR-05, contract-interface.md §2): after a complete store → register → grant →
 * load → recordRelease flow, the input of every transaction and every event log since the test began
 * must contain no CID, no planted clinical text, no wrapped key, sealed CID or nonce, in raw or hex
 * form. The opaque versionId must be there, which shows the scan does see the data.
 */
@Tag("chain")
class ChainAnchoredPipelineIntegrationTest {

	private static final String PLANTED = "PLANTED-synthetic-diagnosis-c41n";

	private static final byte[] RECORD = ("{\"resourceType\":\"Condition\",\"code\":{\"text\":\"" + PLANTED + "\"}}")
			.getBytes(StandardCharsets.UTF_8);

	private static final HexFormat HEX = HexFormat.of();

	@TempDir
	Path dir;

	private PipelineFixture f;

	private AnvilTestChain chain;

	private StoragePipeline pipeline;

	@BeforeEach
	void open() throws IOException {
		f = new PipelineFixture(dir.resolve("dev.kek"));
		chain = new AnvilTestChain();
		pipeline = new StoragePipeline(f.keys, f.cipher, f.objects, f.manifest, chain.client);
	}

	@AfterEach
	void close() {
		chain.close();
		f.close();
	}

	@Test
	void aVersionLoadsOnlyOnceThePatientRegisteredItsDigest() {
		StoredVersion stored = pipeline.store(PATIENT, RECORD, "Condition", "map-v1", null);
		assertThatThrownBy(() -> pipeline.load(stored.versionId()))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("not registered");

		chain.registerVersion(PATIENT_KEY, stored.versionId(), stored.ciphertextDigest(), stored.replacesVersionId());
		assertThat(pipeline.load(stored.versionId()).plaintext()).isEqualTo(RECORD);
	}

	@Test
	void aRegistrationWithAnotherDigestBlocksTheLoad() {
		StoredVersion stored = pipeline.store(PATIENT, RECORD, "Condition", "map-v1", null);
		chain.registerVersion(PATIENT_KEY, stored.versionId(), Digests.sha256(new byte[] { 9 }), Bytes32.ZERO);
		assertThatThrownBy(() -> pipeline.load(stored.versionId()))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("on-chain registration");
	}

	@Test
	void noCidKeyNonceOrClinicalTextEverReachesTheChain() {
		StoredVersion first = pipeline.store(PATIENT, RECORD, "Condition", "map-v1", null);
		chain.registerVersion(PATIENT_KEY, first.versionId(), first.ciphertextDigest(), first.replacesVersionId());
		StoredVersion correction = pipeline.store(PATIENT, RECORD, "Condition", "map-v1", first.versionId());
		chain.registerVersion(PATIENT_KEY, correction.versionId(), correction.ciphertextDigest(), correction.replacesVersionId());

		Bytes32 scope = ScopeCommitment.compute(PATIENT, List.of(first.versionId(), correction.versionId()));
		Bytes32 grantId = randomId();
		chain.grantAccess(PATIENT_KEY, grantId, CLINICIAN, Purpose.TREATMENT, scope, chain.client.now().timestamp() + 3600);
		assertThat(pipeline.load(first.versionId()).plaintext()).isEqualTo(RECORD);
		assertThat(pipeline.load(correction.versionId()).plaintext()).isEqualTo(RECORD);
		chain.client.recordRelease(randomId(), grantId, CLINICIAN, Purpose.TREATMENT, scope,
				Digests.sha256("encrypted receipt".getBytes(StandardCharsets.UTF_8)));

		List<String> forbidden = new ArrayList<>();
		forbidden.add(PLANTED);
		forbidden.addAll(f.nodeA.pins);
		for (StoredVersion v : List.of(first, correction)) {
			StorageManifestEntry entry = f.manifest.findByVersionId(v.versionId()).orElseThrow();
			forbidden.add(HEX.formatHex(entry.wrappedKey()));
			forbidden.add(HEX.formatHex(entry.cidEncrypted()));
		}
		for (String cid : f.nodeA.pins) {
			byte[] envelope = f.nodeA.local.get(cid);
			forbidden.add(HEX.formatHex(Arrays.copyOfRange(envelope, 5, 17))); // GCM nonce
		}
		assertThat(f.nodeA.pins).hasSize(2);

		List<String> onChain = chain.chainDataSinceStart();
		assertThat(onChain).isNotEmpty();
		assertThat(String.join("|", onChain)).as("the scan sees the opaque ids that are meant to be there")
				.contains(first.versionId().toHex().substring(2)).contains(first.ciphertextDigest().toHex().substring(2));
		for (String secret : forbidden) {
			String asHex = HEX.formatHex(secret.getBytes(StandardCharsets.US_ASCII));
			for (String data : onChain) {
				assertThat(data).doesNotContain(secret.toLowerCase()).doesNotContain(asHex);
			}
		}
	}
}
