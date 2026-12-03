package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;

/**
 * NFR-06: runs the real pipeline bean with DEBUG logging, through success, tampering and outage, and
 * checks that the console never shows the planted clinical text, a CID, the patient's full address,
 * a full versionId or digest, a wrapped key or the KEK.
 */
@SpringBootTest(properties = { "logging.level.com.careconsent=DEBUG", "logging.level.org.springframework.jdbc=DEBUG" })
@ExtendWith(OutputCaptureExtension.class)
class PipelineLogLeakTest {

	private static final String PLANTED = "PLANTED-synthetic-diagnosis-7f3a";

	private static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	private static final FakeKuboNode NODE_A = start();

	private static final FakeKuboNode NODE_B = start();

	private static Path kekPath;

	@Autowired
	StoragePipeline pipeline;

	@Autowired
	StorageManifestRepository manifest;

	@Autowired
	JdbcClient jdbc;

	private static FakeKuboNode start() {
		try {
			return new FakeKuboNode();
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	@DynamicPropertySource
	static void isolate(DynamicPropertyRegistry registry) throws IOException {
		kekPath = Files.createTempDirectory("cc-log-leak").resolve("test.kek");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:log-leak;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", kekPath::toString);
		registry.add("careconsent.keys.generate-if-missing", () -> "true");
		registry.add("careconsent.ipfs.node-a-api-url", NODE_A::apiUrl);
		registry.add("careconsent.ipfs.node-b-api-url", NODE_B::apiUrl);
	}

	/** The patient's wallet registered exactly what was stored; the chain itself is not under test here. */
	@TestConfiguration
	static class RegisteredAsStored {

		@Bean
		@Primary
		VersionAnchors registeredAsStored(StorageManifestRepository manifest) {
			return new FakeAnchors(manifest);
		}
	}

	@AfterAll
	static void stop() {
		NODE_A.close();
		NODE_B.close();
	}

	@Test
	void thePipelineNeverLogsContentIdentifiersOrKeys(CapturedOutput output) throws IOException {
		byte[] record = ("{\"resourceType\":\"Condition\",\"code\":{\"text\":\"" + PLANTED + "\"}}")
				.getBytes(StandardCharsets.UTF_8);
		List<String> forbidden = new ArrayList<>(List.of(PLANTED, PATIENT.value()));

		// Success path: store, correct, load (including a fallback read from node B).
		StoredVersion first = pipeline.store(PATIENT, record, "Condition", "map-v1", null);
		StoredVersion second = pipeline.store(PATIENT, record, "Condition", "map-v1", first.versionId());
		assertThat(pipeline.load(first.versionId()).plaintext()).isEqualTo(record);
		NODE_A.fault.set(FakeKuboNode.Fault.ERROR_500);
		assertThat(pipeline.load(second.versionId()).plaintext()).isEqualTo(record);

		// Failure paths: tampered object, then both nodes unavailable.
		NODE_A.fault.set(FakeKuboNode.Fault.CORRUPT_CAT);
		NODE_B.fault.set(FakeKuboNode.Fault.CORRUPT_CAT);
		assertThatThrownBy(() -> pipeline.load(first.versionId())).isInstanceOf(IntegrityException.class);
		NODE_A.fault.set(FakeKuboNode.Fault.ERROR_500);
		NODE_B.fault.set(FakeKuboNode.Fault.ERROR_500);
		assertThatThrownBy(() -> pipeline.load(first.versionId())).isInstanceOf(StorageUnavailableException.class);
		assertThatThrownBy(() -> pipeline.store(PATIENT, record, "Condition", "map-v1", null))
				.isInstanceOf(StorageUnavailableException.class);
		NODE_A.fault.set(FakeKuboNode.Fault.NONE);
		NODE_B.fault.set(FakeKuboNode.Fault.NONE);

		forbidden.addAll(NODE_A.pins);
		for (StoredVersion stored : List.of(first, second)) {
			forbidden.add(stored.versionId().toHex());
			forbidden.add(stored.ciphertextDigest().toHex());
			StorageManifestEntry entry = manifest.findByVersionId(stored.versionId()).orElseThrow();
			forbidden.add(Base64.getEncoder().encodeToString(entry.wrappedKey()));
			forbidden.add(HexFormat.of().formatHex(entry.wrappedKey()));
		}
		byte[] kek = Files.readAllBytes(kekPath);
		forbidden.add(Base64.getEncoder().encodeToString(kek));
		forbidden.add(HexFormat.of().formatHex(kek));

		assertThat(NODE_A.pins).isNotEmpty();
		assertThat(output.getOut()).contains("Stored record version").contains("Loaded and verified record version");
		for (String secret : forbidden) {
			assertThat(output.getAll()).as("console output must not contain a planted or secret value")
					.doesNotContain(secret);
		}
	}
}
