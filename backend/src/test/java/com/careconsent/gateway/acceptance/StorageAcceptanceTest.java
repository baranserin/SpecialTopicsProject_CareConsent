package com.careconsent.gateway.acceptance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mockingDetails;
import static org.mockito.Mockito.reset;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.TestMethodOrder;
import org.mockito.InOrder;

import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.AnvilTestChain;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.keys.WrappedKey;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.semantic.HealthRecordImporter;
import com.careconsent.gateway.storage.Cid;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * O2 on the real stack: TC-STO-001 (1,000 encrypted round trips, digest before unwrap and decryption, fresh
 * key and nonce per version) and TC-STO-002 (the 20 ST-X variants of Enes's storage-negative manifest plus the
 * three registry subcases). Results go to {@code target/acceptance/tc-sto-00*.json}.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class StorageAcceptanceTest extends LiveStackSupport {

	/** A known 32-byte test key that is not the version's DEK (ST-X11–ST-X20). */
	static final byte[] WRONG_KEY = "CareConsent ST-X known wrong key".getBytes(StandardCharsets.US_ASCII);

	AnvilTestChain chain;

	LogCapture logs;

	final List<Imported> versions = new ArrayList<>();

	final Map<String, Object> importTimings = new LinkedHashMap<>();

	@BeforeAll
	void importTheDataset() throws Exception {
		assertThat(WRONG_KEY).hasSize(DataKey.LENGTH);
		chain = new AnvilTestChain();
		logs = LogCapture.attach();
		for (Wallet w : ACC_PATIENTS) {
			chain.fund(w.address());
		}
		List<Path> bundles;
		try (Stream<Path> files = Files.list(REPO.resolve("acceptance/fixtures/valid"))) {
			bundles = files.filter(p -> p.getFileName().toString().endsWith(".fhir.json")).sorted().toList();
		}
		assertThat(bundles).hasSize(50);
		long start = System.nanoTime();
		long registrationNanos = 0;
		for (int i = 0; i < bundles.size(); i++) {
			long t = System.nanoTime();
			List<Imported> imported = importAndRegister(chain, ACC_PATIENTS.get(i), readJson(bundles.get(i)));
			registrationNanos += System.nanoTime() - t;
			versions.addAll(imported);
		}
		importTimings.put("bundles", bundles.size());
		importTimings.put("importAndRegisterSeconds", (System.nanoTime() - start) / 1e9);
		importTimings.put("registrationTransactions", versions.size());
	}

	@AfterAll
	void close() {
		if (logs != null) {
			logs.detach();
		}
		if (chain != null) {
			chain.close();
		}
	}

	// --- TC-STO-001 ---------------------------------------------------------------------------------

	@Test
	@Order(1)
	void tcSto001_thousandEncryptedRoundTrips() {
		assertThat(versions).hasSize(1000);
		Map<String, Long> byType = versions.stream()
				.collect(Collectors.groupingBy(Imported::resourceType, TreeMap::new, Collectors.counting()));
		assertThat(byType).containsExactlyEntriesOf(new TreeMap<>(Map.of("AllergyIntolerance", 250L, "Condition", 250L,
				"MedicationStatement", 250L, "Observation", 250L)));

		Set<String> dekFingerprints = new HashSet<>();
		doAnswer(inv -> {
			DataKey dek = (DataKey) inv.callRealMethod();
			byte[] material = dek.copyMaterial();
			dekFingerprints.add(HEX.formatHex(Digests.sha256(material).toBytes()));
			Arrays.fill(material, (byte) 0);
			return dek;
		}).when(keys).unwrap(any(), any());

		Set<String> nonceFingerprints = new HashSet<>();
		Set<String> cidFingerprints = new HashSet<>();
		Set<String> envelopeDigests = new HashSet<>();
		int digestMatchesManifest = 0;
		int digestMatchesRegistry = 0;
		int ownerMatches = 0;
		int orderedBeforeDecrypt = 0;
		int payloadEqual = 0;
		int ciphertextOnly = 0;
		int pinnedOnBoth = 0;
		long verifyStart = System.nanoTime();
		for (Imported v : versions) {
			StorageManifestEntry entry = manifest.findByVersionId(v.versionId()).orElseThrow();
			Cid cid = cidOf(v.versionId());
			cidFingerprints.add(HEX.formatHex(Digests.sha256(cid.value().getBytes(StandardCharsets.US_ASCII)).toBytes()));

			// Independent check by the test: SHA-256 of the exact bytes a Kubo node returns.
			byte[] retrieved = KUBO_B.cat(cid, 16 * 1024 * 1024 + 64);
			Bytes32 digest = Digests.sha256(retrieved);
			AnchoredVersion registered = chain.client.anchoredVersion(v.versionId()).orElseThrow();
			digestMatchesManifest += digest.equals(entry.ciphertextDigest()) ? 1 : 0;
			digestMatchesRegistry += digest.equals(registered.ciphertextDigest()) ? 1 : 0;
			ownerMatches += registered.owner().equals(entry.owner()) && entry.owner().equals(v.owner().address()) ? 1 : 0;
			envelopeDigests.add(digest.toHex());
			nonceFingerprints.add(HEX.formatHex(Digests.sha256(Arrays.copyOfRange(retrieved, 5, 17)).toBytes()));
			String resourceId = v.resourceId();
			boolean opaque = retrieved[0] == 'C' && retrieved[1] == 'C' && retrieved[2] == 'E' && retrieved[3] == '1'
					&& !new String(retrieved, StandardCharsets.ISO_8859_1).contains(resourceId)
					&& !new String(retrieved, StandardCharsets.ISO_8859_1).contains(v.resourceType());
			ciphertextOnly += opaque ? 1 : 0;
			pinnedOnBoth += objects.isPinnedOnBothNodes(cid) ? 1 : 0;

			// The gateway's own load: all three checks before unwrap, unwrap before decryption.
			clearInvocations(objects, chainClient, keys, cipher);
			byte[] plaintext = storage.load(v.versionId()).plaintext();
			InOrder order = inOrder(objects, chainClient, keys, cipher);
			order.verify(objects).get(cid);
			order.verify(chainClient).anchoredVersion(v.versionId());
			order.verify(keys).unwrap(eq(v.versionId()), any(WrappedKey.class));
			order.verify(cipher).decryptEnvelope(any(DataKey.class), eq(v.versionId()), any());
			orderedBeforeDecrypt++;

			JsonNode payload = HealthRecordImporter.readPayload(plaintext);
			payloadEqual += payload.get("fhirResource").equals(v.resource()) ? 1 : 0;
		}
		double verifySeconds = (System.nanoTime() - verifyStart) / 1e9;

		// Every patient sees all 20 of their versions as registered through the API.
		int registeredInApi = 0;
		for (Wallet w : ACC_PATIENTS) {
			Exchange ex = call("GET", "/api/records", w, Role.PATIENT, null);
			assertThat(ex.status()).isEqualTo(200);
			for (JsonNode record : ex.json()) {
				for (JsonNode version : record.get("versions")) {
					registeredInApi += "registered".equals(version.get("registration").asString()) ? 1 : 0;
				}
			}
		}

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("testCase", "TC-STO-001");
		result.put("environment", environment(chain));
		result.put("import", importTimings);
		result.put("versions", versions.size());
		result.put("byResourceType", byType);
		result.put("patients", ACC_PATIENTS.size());
		result.put("digestMatchesManifest", digestMatchesManifest);
		result.put("digestMatchesRegistry", digestMatchesRegistry);
		result.put("registeredOwnerMatchesManifestOwner", ownerMatches);
		result.put("checksBeforeUnwrapAndDecrypt", orderedBeforeDecrypt);
		result.put("payloadEqualsAcceptedInput", payloadEqual);
		result.put("privateObjectIsCiphertext", ciphertextOnly);
		result.put("pinnedOnBothNodes", pinnedOnBoth);
		result.put("distinctVersionIds", versions.stream().map(Imported::versionId).distinct().count());
		result.put("distinctCids", cidFingerprints.size());
		result.put("distinctEnvelopeDigests", envelopeDigests.size());
		result.put("distinctNonces", nonceFingerprints.size());
		result.put("distinctDataKeys", dekFingerprints.size());
		result.put("registeredInRecordsApi", registeredInApi);
		result.put("verificationSeconds", verifySeconds);
		write("tc-sto-001.json", result);

		assertThat(digestMatchesManifest).isEqualTo(1000);
		assertThat(digestMatchesRegistry).isEqualTo(1000);
		assertThat(ownerMatches).isEqualTo(1000);
		assertThat(orderedBeforeDecrypt).isEqualTo(1000);
		assertThat(payloadEqual).isEqualTo(1000);
		assertThat(ciphertextOnly).isEqualTo(1000);
		assertThat(pinnedOnBoth).isEqualTo(1000);
		assertThat(cidFingerprints).hasSize(1000);
		assertThat(nonceFingerprints).hasSize(1000);
		assertThat(dekFingerprints).hasSize(1000);
		assertThat(registeredInApi).isEqualTo(1000);
	}

	@Test
	@Order(2)
	void tcSto001_repeatPairGetsFreshKeyNonceAndObject() {
		Wallet owner = ACC_PATIENTS.get(0);
		JsonNode full = readJson(REPO.resolve("acceptance/fixtures/valid/acc001.fhir.json"));
		ObjectNode single = (ObjectNode) full.deepCopy();
		ArrayNode entries = single.putArray("entry");
		for (JsonNode e : full.get("entry")) {
			String id = e.get("resource").get("id").asString();
			if (id.equals("ACC001") || id.equals("ACC001-cond-01")) {
				entries.add(e);
			}
		}
		Imported first = importAndRegister(chain, owner, single).get(0);
		Imported second = importAndRegister(chain, owner, single).get(0);

		Set<String> deks = new HashSet<>();
		doAnswer(inv -> {
			DataKey dek = (DataKey) inv.callRealMethod();
			byte[] material = dek.copyMaterial();
			deks.add(HEX.formatHex(Digests.sha256(material).toBytes()));
			Arrays.fill(material, (byte) 0);
			return dek;
		}).when(keys).unwrap(any(), any());
		byte[] a = storage.load(first.versionId()).plaintext();
		byte[] b = storage.load(second.versionId()).plaintext();
		byte[] envA = KUBO_A.cat(cidOf(first.versionId()), 1 << 24);
		byte[] envB = KUBO_A.cat(cidOf(second.versionId()), 1 << 24);

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("testCase", "TC-STO-001 repeat pair");
		result.put("identicalAcceptedPayload", Arrays.equals(a, b));
		result.put("distinctVersionIds", !first.versionId().equals(second.versionId()));
		result.put("distinctCids", !cidOf(first.versionId()).equals(cidOf(second.versionId())));
		result.put("distinctNonces", !Arrays.equals(Arrays.copyOfRange(envA, 5, 17), Arrays.copyOfRange(envB, 5, 17)));
		result.put("distinctCiphertexts", !Arrays.equals(envA, envB));
		result.put("distinctDataKeys", deks.size() == 2);
		write("tc-sto-001-repeat-pair.json", result);

		assertThat(result.values().stream().skip(1)).allMatch(Boolean.TRUE::equals);
	}

	// --- TC-STO-002 ---------------------------------------------------------------------------------

	/** The first ten registered O2 versions in ascending (patientId, resourceType, resourceId) order: V01–V10. */
	List<Imported> sources() {
		return versions.stream()
				.sorted(Comparator.comparing(Imported::patientId).thenComparing(Imported::resourceType)
						.thenComparing(Imported::resourceId))
				.limit(10).toList();
	}

	/** What one variant (or control) did, observed at the storage boundary and at the release API. */
	record Observation(String stage, int unwrapCalls, int decryptCalls, boolean plaintextReturned,
			int apiStatus, String apiCode, long receiptsAdded, long blocksMined, boolean keyInResponseOrLogs) {
	}

	int calls(Object spy, String method) {
		return (int) mockingDetails(spy).getInvocations().stream().filter(i -> i.getMethod().getName().equals(method))
				.count();
	}

	Observation observe(Imported v, Bytes32 grantId, byte[] dek) {
		String dekHex = HEX.formatHex(dek);
		String dekB64 = Base64.getEncoder().encodeToString(dek);
		int logStart = logs.snapshot().size();

		clearInvocations(objects, chainClient, keys, cipher);
		String stage;
		boolean plaintext = false;
		try {
			storage.load(v.versionId());
			stage = "none (loaded)";
			plaintext = true;
		}
		catch (IntegrityException ex) {
			stage = stageOf(ex.getMessage());
		}
		catch (ChainUnavailableException ex) {
			stage = "registry-unavailable";
		}
		int unwraps = calls(keys, "unwrap");
		int decrypts = calls(cipher, "decryptEnvelope");

		long receipts = receiptRows();
		long block = chain.client.now().blockNumber();
		clearInvocations(objects, chainClient, keys, cipher);
		Exchange ex = query("T2", CLINICIAN, grantId, v.owner(), null);
		unwraps += calls(keys, "unwrap");
		decrypts += calls(cipher, "decryptEnvelope");
		String code = ex.json().path("code").asString();
		boolean released = ex.status() == 200 && !ex.json().path("rows").isMissingNode();
		List<String> newLogs = logs.snapshot().subList(logStart, logs.snapshot().size());
		boolean keySeen = ex.body().contains(dekHex) || ex.body().contains(dekB64)
				|| newLogs.stream().anyMatch(l -> l.contains(dekHex) || l.contains(dekB64));
		return new Observation(stage, unwraps, decrypts, plaintext || released, ex.status(), code,
				receiptRows() - receipts, chain.client.now().blockNumber() - block, keySeen);
	}

	/** Maps the gateway's integrity message to the stage that refused (most specific first). */
	static String stageOf(String message) {
		if (message.contains("on-chain owner")) {
			return "registry-owner";
		}
		if (message.contains("on-chain registration")) {
			return "registry-digest";
		}
		if (message.contains("ciphertext digest does not match the manifest")) {
			return "digest-before-decryption";
		}
		if (message.contains("authentication failed")) {
			return "AES-GCM-authentication";
		}
		return "integrity: " + message;
	}

	@Test
	@Order(3)
	void tcSto002_twentyStorageNegativesAndThreeRegistrySubcases() {
		JsonNode negatives = readJson(REPO.resolve("acceptance/fixtures/storage-negative-manifest.json"));
		List<Imported> sources = sources();
		Map<String, Imported> byLabel = new LinkedHashMap<>();
		Map<String, Bytes32> grants = new LinkedHashMap<>();
		for (int i = 0; i < sources.size(); i++) {
			String label = String.format("V%02d", i + 1);
			byLabel.put(label, sources.get(i));
			grants.put(label, grant(chain, sources.get(i).owner(), CLINICIAN, Purpose.TREATMENT,
					List.of(sources.get(i).versionId())));
		}
		AesGcmCipher plainCipher = new AesGcmCipher();

		List<Map<String, Object>> rows = new ArrayList<>();
		for (JsonNode variant : negatives.get("variants")) {
			String id = variant.get("id").asString();
			String label = variant.get("source").asString();
			Imported v = byLabel.get(label);
			Bytes32 grantId = grants.get(label);
			Cid cid = cidOf(v.versionId());
			byte[] dek = privilegedDek(v.versionId());

			Observation before = observe(v, grantId, dek);
			boolean digestMatch;
			if (variant.get("expectedStage").asString().equals("digest-before-decryption")) {
				byte[] original = KUBO_A.cat(cid, 1 << 24);
				byte[] tampered = original.clone();
				tampered[17] ^= 0x01; // low bit of the first ciphertext-body byte, in a retrieval copy only
				digestMatch = Digests.sha256(tampered).equals(v.digest());
				doAnswer(inv -> tampered.clone()).when(objects).get(cid);
			}
			else {
				digestMatch = Digests.sha256(KUBO_A.cat(cid, 1 << 24)).equals(v.digest());
				doAnswer(inv -> plainCipher.decryptEnvelope(DataKey.copyOf(WRONG_KEY), inv.getArgument(1), inv.getArgument(2)))
						.when(cipher).decryptEnvelope(any(), eq(v.versionId()), any());
			}
			Observation faulted = observe(v, grantId, dek);
			reset(objects, cipher);
			Observation after = observe(v, grantId, dek);

			Map<String, Object> row = new LinkedHashMap<>();
			row.put("id", id);
			row.put("source", label);
			row.put("version", v.versionId().toHex().substring(0, 10) + "…");
			row.put("controlBefore", before.apiStatus() + " " + before.apiCode());
			row.put("observedStage", faulted.stage());
			row.put("expectedStage", variant.get("expectedStage").asString());
			row.put("digestMatch", digestMatch);
			row.put("expectedDigestMatch", variant.get("expectedDigestMatch").asBoolean());
			row.put("decryptCall", faulted.decryptCalls() > 0);
			row.put("expectedDecryptCall", variant.get("expectedDecryptCall").asBoolean());
			row.put("unwrapCalls", faulted.unwrapCalls()); // storage-boundary load + release API attempt
			row.put("keyDisclosure", faulted.keyInResponseOrLogs());
			row.put("expectedKeyDisclosure", variant.get("expectedKeyDisclosure").asBoolean());
			row.put("plaintextRelease", faulted.plaintextReturned());
			row.put("expectedPlaintextRelease", variant.get("expectedPlaintextRelease").asBoolean());
			row.put("apiStatus", faulted.apiStatus());
			row.put("apiCode", faulted.apiCode());
			row.put("receiptsAdded", faulted.receiptsAdded());
			row.put("transactionsMined", faulted.blocksMined());
			row.put("settlement", faulted.blocksMined() > 0);
			row.put("expectedSettlement", variant.get("expectedSettlement").asBoolean());
			row.put("controlAfter", after.apiStatus() + " " + after.apiCode());
			row.put("pass", faulted.stage().equals(variant.get("expectedStage").asString())
					&& digestMatch == variant.get("expectedDigestMatch").asBoolean()
					&& (faulted.decryptCalls() > 0) == variant.get("expectedDecryptCall").asBoolean()
					&& !faulted.keyInResponseOrLogs() && !faulted.plaintextReturned() && faulted.receiptsAdded() == 0
					&& faulted.blocksMined() == 0 && before.apiStatus() == 200 && after.apiStatus() == 200);
			rows.add(row);
		}

		List<Map<String, Object>> registry = new ArrayList<>();
		Imported v01 = byLabel.get("V01");
		AnchoredVersion real = chain.client.anchoredVersion(v01.versionId()).orElseThrow();
		byte[] dek = privilegedDek(v01.versionId());
		Map<String, String> expectedStage = Map.of("incorrect registered digest", "registry-digest",
				"incorrect registered owner", "registry-owner", "blockchain unavailable", "registry-unavailable");
		Map<String, Runnable> subcases = new LinkedHashMap<>();
		subcases.put("incorrect registered digest", () -> doAnswer(inv -> Optional.of(new AnchoredVersion(real.versionId(),
				real.owner(), Digests.sha256(new byte[] { 1 }), real.replacesVersionId(), real.registeredAt(), false)))
				.when(chainClient).anchoredVersion(v01.versionId()));
		subcases.put("incorrect registered owner", () -> doAnswer(inv -> Optional.of(new AnchoredVersion(real.versionId(),
				EvmAddress.of(OTHER_CLINICIAN.address().value()), real.ciphertextDigest(), real.replacesVersionId(),
				real.registeredAt(), false))).when(chainClient).anchoredVersion(v01.versionId()));
		subcases.put("blockchain unavailable", () -> doThrow(new ChainUnavailableException("injected by the test"))
				.when(chainClient).anchoredVersion(v01.versionId()));
		for (Map.Entry<String, Runnable> subcase : subcases.entrySet()) {
			subcase.getValue().run();
			Observation o = observe(v01, grants.get("V01"), dek);
			reset(chainClient);
			Observation after = observe(v01, grants.get("V01"), dek);
			Map<String, Object> row = new LinkedHashMap<>();
			row.put("subcase", subcase.getKey());
			row.put("observedStage", o.stage());
			row.put("expectedStage", expectedStage.get(subcase.getKey()));
			row.put("unwrapCalls", o.unwrapCalls());
			row.put("decryptCalls", o.decryptCalls());
			row.put("keyDisclosure", o.keyInResponseOrLogs());
			row.put("plaintextRelease", o.plaintextReturned());
			row.put("apiStatus", o.apiStatus());
			row.put("apiCode", o.apiCode());
			row.put("receiptsAdded", o.receiptsAdded());
			row.put("transactionsMined", o.blocksMined());
			row.put("controlAfter", after.apiStatus() + " " + after.apiCode());
			row.put("pass", o.stage().equals(expectedStage.get(subcase.getKey())) && o.unwrapCalls() == 0
					&& o.decryptCalls() == 0 && !o.keyInResponseOrLogs()
					&& !o.plaintextReturned() && o.receiptsAdded() == 0 && o.blocksMined() == 0 && after.apiStatus() == 200);
			registry.add(row);
		}

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("testCase", "TC-STO-002");
		result.put("environment", environment(chain));
		result.put("sources", byLabel.entrySet().stream().collect(Collectors.toMap(Map.Entry::getKey,
				e -> e.getValue().patientId() + "/" + e.getValue().resourceType() + "/" + e.getValue().resourceId(),
				(x, y) -> x, LinkedHashMap::new)));
		result.put("variants", rows);
		result.put("registrySubcases", registry);
		write("tc-sto-002.json", result);

		assertThat(rows).hasSize(20).allSatisfy(r -> assertThat(r.get("pass")).as(r.toString()).isEqualTo(true));
		assertThat(registry).hasSize(3).allSatisfy(r -> assertThat(r.get("pass")).as(r.toString()).isEqualTo(true));
	}

	/** The version's DEK, read by the test only to prove it never shows up in a response or log. */
	byte[] privilegedDek(Bytes32 versionId) {
		StorageManifestEntry entry = manifest.findByVersionId(versionId).orElseThrow();
		try (DataKey dek = keys.unwrap(versionId, WrappedKey.fromBytes(entry.wrappedKey()))) {
			return dek.copyMaterial();
		}
	}
}
