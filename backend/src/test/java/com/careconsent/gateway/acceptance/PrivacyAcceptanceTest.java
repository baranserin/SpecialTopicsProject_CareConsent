package com.careconsent.gateway.acceptance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.zip.GZIPInputStream;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;

import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.AnvilTestChain;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.keys.WrappedKey;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.storage.Cid;
import com.careconsent.gateway.storage.StorageUnavailableException;

import tools.jackson.databind.JsonNode;

/**
 * TC-SEC-001 on the real stack. P01 and P02 are imported with planted synthetic markers (renamed patient ids,
 * a clinical note and a direct identifier in every clinical resource). The run covers import and storage,
 * treatment queries, the private audit, a research export with settlement, rejected releases and an
 * unavailable release. Then every evidence surface is scanned: transaction calldata, event logs, the whole
 * contract state ({@code anvil_dumpState}), the envelopes on both Kubo nodes, the gateway database, every API
 * body and every routine log line. Only counts are recorded, never a matched value.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PrivacyAcceptanceTest extends LiveStackSupport {

	static final String CLINICAL_P01 = "SYN-CLIN-NOTE-P01-Q7RV";

	static final String CLINICAL_P02 = "SYN-CLIN-NOTE-P02-K3WD";

	static final String DIRECT_ID_P01 = "SYN-DIRECT-ID-P01-M5ZT";

	static final String DIRECT_ID_P02 = "SYN-DIRECT-ID-P02-T9HC";

	static final String PATIENT_ID_P01 = "SYNPAT-P01-X8NB";

	static final String PATIENT_ID_P02 = "SYNPAT-P02-H2LC";

	static final List<String> FIELDS = List.of("effectivePeriod", "medicationCodeableConcept", "status");

	AnvilTestChain chain;

	LogCapture logs;

	List<Imported> p01;

	List<Imported> p02;

	/** Which operation produced each exchange, and whose data it may legitimately show. */
	final Map<Exchange, String> operation = new LinkedHashMap<>();

	final Map<Exchange, Wallet> ownView = new LinkedHashMap<>();

	/** The dev profile logs com.careconsent at DEBUG; the scan covers that level too. */
	ch.qos.logback.classic.Level previousLevel;

	@BeforeAll
	void run() {
		chain = new AnvilTestChain();
		ch.qos.logback.classic.Logger app = (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger("com.careconsent");
		previousLevel = app.getLevel();
		app.setLevel(ch.qos.logback.classic.Level.DEBUG);
		logs = LogCapture.attach();
		chain.fund(SEC_P01.address());
		chain.fund(SEC_P02.address());

		// 1. Import and storage.
		p01 = importAndRegister(chain, SEC_P01, marked(readJson(REPO.resolve("semantic/fixtures/valid/p01.fhir.json")), "P01",
				PATIENT_ID_P01, CLINICAL_P01, DIRECT_ID_P01));
		p02 = importAndRegister(chain, SEC_P02, marked(readJson(REPO.resolve("semantic/fixtures/valid/p02.fhir.json")), "P02",
				PATIENT_ID_P02, CLINICAL_P02, DIRECT_ID_P02));
		note("import", exchanges.get(0), SEC_P01);
		note("import", exchanges.get(1), SEC_P02);
		note("own records", call("GET", "/api/records", SEC_P01, Role.PATIENT, null), SEC_P01);
		note("own records", call("GET", "/api/records", SEC_P02, Role.PATIENT, null), SEC_P02);

		// 2. Treatment queries.
		Bytes32 g1 = grant(chain, SEC_P01, CLINICIAN, Purpose.TREATMENT, ids(p01));
		Bytes32 g2 = grant(chain, SEC_P02, CLINICIAN, Purpose.TREATMENT, ids(p02));
		for (String t : List.of("T1", "T2", "T3", "T4", "T5")) {
			String end = t.equals("T2") || t.equals("T3") ? null : "2026-12-01T00:00:00Z";
			note("treatment query", query(t, CLINICIAN, g1, SEC_P01, end), null);
		}
		note("treatment query", query("T1", CLINICIAN, g2, SEC_P02, "2026-12-01T00:00:00Z"), null);

		// 3. Research export and settlement.
		List<Bytes32> researchScope = p01.stream().filter(v -> v.resourceType().equals("MedicationStatement"))
				.map(Imported::versionId).toList();
		chain.mintTestCredits(DEPLOYER.key(), RESEARCHER.address(), 100);
		Bytes32 requestId = AnvilTestChain.randomId();
		chain.fundResearchRequest(RESEARCHER.key(), requestId, SEC_P01.address(),
				ScopeCommitment.compute(SEC_P01.address(), researchScope), 10, chain.client.now().timestamp() + 86_400);
		note("research terms", call("POST", "/api/research-requests/" + requestId.toHex() + "/terms", RESEARCHER,
				Role.RESEARCHER, "{\"studyPurpose\":\"Synthetic antibiotic exposure study\",\"fields\":[\"effectivePeriod\","
						+ "\"medicationCodeableConcept\",\"status\"],\"versionIds\":" + jsonIds(researchScope) + "}"), null);
		Bytes32 rg = grant(chain, SEC_P01, RESEARCHER, Purpose.RESEARCH, researchScope);
		note("research export", call("POST", "/api/research/exports", RESEARCHER, Role.RESEARCHER,
				"{\"requestId\":\"" + requestId.toHex() + "\",\"grantId\":\"" + rg.toHex() + "\"}"), null);

		// 4. Private audit.
		note("own receipts", call("GET", "/api/receipts", SEC_P01, Role.PATIENT, null), SEC_P01);
		note("own receipts", call("GET", "/api/receipts", SEC_P02, Role.PATIENT, null), SEC_P02);

		// 5. Rejected releases: another clinician, another patient, a revoked grant.
		note("rejected: wrong clinician", query("T1", OTHER_CLINICIAN, g1, SEC_P01, null), null);
		note("rejected: wrong patient", query("T1", CLINICIAN, g2, SEC_P01, null), null);
		note("rejected: receipts as clinician", call("GET", "/api/receipts", CLINICIAN, Role.CLINICIAN, null), null);
		chain.revokeGrant(SEC_P01.key(), g1);
		note("rejected: revoked", query("T1", CLINICIAN, g1, SEC_P01, null), null);

		// 6. Unavailable release: neither IPFS node can return the envelope.
		Bytes32 g3 = grant(chain, SEC_P01, CLINICIAN, Purpose.TREATMENT, List.of(p01.get(0).versionId()));
		Cid unavailable = cidOf(p01.get(0).versionId());
		doThrow(new StorageUnavailableException("injected by the test")).when(objects).get(unavailable);
		note("unavailable", query("T2", CLINICIAN, g3, SEC_P01, null), null);
		reset(objects);
	}

	@AfterAll
	void close() {
		((ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger("com.careconsent")).setLevel(previousLevel);
		if (logs != null) {
			logs.detach();
		}
		if (chain != null) {
			chain.close();
		}
	}

	void note(String op, Exchange ex, Wallet owner) {
		operation.put(ex, op);
		if (owner != null) {
			ownView.put(ex, owner);
		}
	}

	static List<Bytes32> ids(List<Imported> list) {
		return list.stream().map(Imported::versionId).toList();
	}

	// --- markers ------------------------------------------------------------------------------------

	/** A class of forbidden values, in every form a surface could hold them. */
	record Marker(String name, List<String> raw, List<String> hex) {
	}

	static String asciiHex(String s) {
		return HEX.formatHex(s.getBytes(StandardCharsets.UTF_8));
	}

	Marker text(String name, String... values) {
		return new Marker(name, List.of(values), Arrays.stream(values).map(PrivacyAcceptanceTest::asciiHex).toList());
	}

	List<Marker> markers() {
		List<Imported> all = new ArrayList<>(p01);
		all.addAll(p02);
		List<String> cids = new ArrayList<>();
		List<String> wrapped = new ArrayList<>();
		List<String> sealedCids = new ArrayList<>();
		List<String> deks = new ArrayList<>();
		List<String> nonces = new ArrayList<>();
		for (Imported v : all) {
			StorageManifestEntry entry = manifest.findByVersionId(v.versionId()).orElseThrow();
			Cid cid = cidOf(v.versionId());
			cids.add(cid.value());
			wrapped.add(HEX.formatHex(entry.wrappedKey()));
			sealedCids.add(HEX.formatHex(entry.cidEncrypted()));
			try (DataKey dek = keys.unwrap(v.versionId(), WrappedKey.fromBytes(entry.wrappedKey()))) {
				deks.add(HEX.formatHex(dek.copyMaterial()));
			}
			nonces.add(HEX.formatHex(Arrays.copyOfRange(KUBO_A.cat(cid, 1 << 24), 5, 17)));
		}
		List<Marker> out = new ArrayList<>();
		out.add(text("clinical text", CLINICAL_P01, CLINICAL_P02));
		out.add(text("direct identifier", DIRECT_ID_P01, DIRECT_ID_P02));
		out.add(text("plaintext patient id", PATIENT_ID_P01, PATIENT_ID_P02));
		out.add(new Marker("raw CID", cids, cids.stream().map(PrivacyAcceptanceTest::asciiHex).toList()));
		out.add(new Marker("data key (DEK)", concat(deks, base64(deks)), deks));
		out.add(new Marker("wrapped key", concat(wrapped, base64(wrapped)), wrapped));
		out.add(new Marker("sealed CID", concat(sealedCids, base64(sealedCids)), sealedCids));
		out.add(new Marker("GCM nonce", concat(nonces, base64(nonces)), nonces));
		List<String> walletKeys = List.of(SEC_P01.key().substring(2), SEC_P02.key().substring(2));
		out.add(new Marker("wallet private key", walletKeys, walletKeys));
		try {
			byte[] kek = Files.readAllBytes(kekFile);
			String kekText = new String(kek, StandardCharsets.US_ASCII).trim();
			out.add(new Marker("KEK", List.of(kekText, HEX.formatHex(kek)), List.of(HEX.formatHex(kek))));
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
		return out;
	}

	static List<String> base64(List<String> hexValues) {
		return hexValues.stream().map(h -> Base64.getEncoder().encodeToString(HEX.parseHex(h))).toList();
	}

	static List<String> concat(List<String> a, List<String> b) {
		List<String> out = new ArrayList<>(a);
		out.addAll(b);
		return out;
	}

	/** Number of haystack items that contain at least one form of the marker. */
	static long hits(Marker m, List<String> haystacks, boolean hexSurface) {
		List<String> needles = hexSurface ? m.hex().stream().map(String::toLowerCase).toList() : m.raw();
		return haystacks.stream().filter(h -> needles.stream().anyMatch(h::contains)).count();
	}

	// --- surfaces -----------------------------------------------------------------------------------

	List<String> chainState() {
		String hex = chain.raw("anvil_dumpState").asString();
		try (GZIPInputStream in = new GZIPInputStream(new ByteArrayInputStream(HEX.parseHex(hex.substring(2))))) {
			return List.of(new String(in.readAllBytes(), StandardCharsets.UTF_8).toLowerCase());
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	List<String> ipfsObjects() {
		List<String> out = new ArrayList<>();
		for (Imported v : concat2(p01, p02)) {
			Cid cid = cidOf(v.versionId());
			for (var node : List.of(KUBO_A, KUBO_B)) {
				byte[] envelope = node.cat(cid, 1 << 24);
				assertThat(new String(envelope, 0, 4, StandardCharsets.US_ASCII)).isEqualTo("CCE1");
				out.add(new String(envelope, StandardCharsets.ISO_8859_1));
			}
		}
		return out;
	}

	static List<Imported> concat2(List<Imported> a, List<Imported> b) {
		List<Imported> out = new ArrayList<>(a);
		out.addAll(b);
		return out;
	}

	/** Every cell of every gateway table, as text and (for binary columns) as hex. */
	List<String> database() {
		List<String> out = new ArrayList<>();
		List<String> tables = jdbc.sql("SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'PUBLIC'")
				.query(String.class).list();
		for (String table : tables) {
			for (Map<String, Object> row : jdbc.sql("SELECT * FROM " + table).query().listOfRows()) {
				for (Object value : row.values()) {
					if (value instanceof byte[] bytes) {
						out.add(new String(bytes, StandardCharsets.ISO_8859_1));
						out.add(HEX.formatHex(bytes));
					}
					else if (value != null) {
						out.add(value.toString());
					}
				}
			}
		}
		return out;
	}

	@Test
	void tcSec001_noForbiddenValueOnAnySurface() {
		List<Marker> markers = markers();
		List<String> chainData = chain.chainDataSinceStart();
		List<String> state = chainState();
		List<String> ipfs = ipfsObjects();
		List<String> db = database();
		List<String> logLines = logs.snapshot();

		// Responses that may show a patient's own data back to that patient (own records view and import result).
		Predicate<Exchange> own = ownView::containsKey;
		List<String> ownResponses = exchanges.stream().filter(own).map(Exchange::body).toList();
		List<String> otherResponses = exchanges.stream().filter(own.negate()).map(Exchange::body).toList();
		List<String> researchExport = operation.entrySet().stream().filter(e -> e.getValue().equals("research export"))
				.map(e -> e.getKey().body()).toList();

		Map<String, Map<String, Long>> table = new LinkedHashMap<>();
		List<String> failures = new ArrayList<>();
		for (Marker m : markers) {
			Map<String, Long> row = new LinkedHashMap<>();
			row.put("chain calldata+events", hits(m, chainData, true));
			row.put("contract state dump", hits(m, state, true));
			row.put("IPFS envelopes (both nodes)", hits(m, ipfs, false));
			boolean dbHoldsIt = m.name().equals("wrapped key") || m.name().equals("sealed CID");
			row.put("gateway database", dbHoldsIt ? -1 : hits(m, db, false));
			row.put("routine logs", hits(m, logLines, false));
			row.put("API: other roles and errors", hits(m, otherResponses, false));
			row.put("API: research export", hits(m, researchExport, false));
			row.put("API: patient's own view", hits(m, ownResponses, false));
			for (Map.Entry<String, Long> cell : row.entrySet()) {
				boolean ownClinical = cell.getKey().equals("API: patient's own view") && (m.name().equals("clinical text")
						|| m.name().equals("direct identifier") || m.name().equals("plaintext patient id"));
				if (cell.getValue() > 0 && !ownClinical) {
					failures.add(m.name() + " @ " + cell.getKey() + " = " + cell.getValue());
				}
			}
			table.put(m.name(), row);
		}

		// Positive controls: the scanners do see what is meant to be there.
		Map<String, Object> controls = new LinkedHashMap<>();
		controls.put("versionIdsOnChain", p01.stream().filter(v -> chainData.stream()
				.anyMatch(d -> d.contains(v.versionId().toHex().substring(2)))).count());
		controls.put("p01Versions", p01.size());
		controls.put("markerInStoredPlaintext", new String(storage.load(p01.get(0).versionId()).plaintext(),
				StandardCharsets.UTF_8).contains(CLINICAL_P01));
		controls.put("ipfsEnvelopesScanned", ipfs.size());
		controls.put("databaseCellsScanned", db.size());
		controls.put("databaseCellsWithStudyPurpose", db.stream().filter(c -> c.contains("Synthetic antibiotic exposure study")).count());
		controls.put("logLinesWithAnchoredRelease", logLines.stream().filter(l -> l.contains("anchored with")).count());
		controls.put("logLinesScanned", logLines.size());
		controls.put("debugLogLinesScanned", logLines.stream().filter(l -> l.startsWith("DEBUG")).count());
		controls.put("chainItemsScanned", chainData.size());
		controls.put("apiExchangesScanned", exchanges.size());
		controls.put("researchExportRecords", researchExport.isEmpty() ? 0 : JSON.readTree(researchExport.get(0)).path("records").size());

		Map<String, String> outcomes = new LinkedHashMap<>();
		for (Map.Entry<Exchange, String> e : operation.entrySet()) {
			outcomes.merge(e.getValue(), e.getKey().status() + " " + e.getKey().code(),
					(a, b) -> a + ", " + b);
		}

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("testCase", "TC-SEC-001");
		result.put("environment", environment(chain));
		result.put("operations", outcomes);
		result.put("hitsPerMarkerAndSurface", table);
		result.put("legend", "items containing the marker; -1 = surface holds it by design (encrypted manifest columns), not scanned");
		result.put("controls", controls);
		result.put("failures", failures);
		write("tc-sec-001.json", result);

		assertThat(outcomes.get("research export")).startsWith("200");
		assertThat(outcomes.get("rejected: wrong clinician")).startsWith("403");
		assertThat(outcomes.get("rejected: wrong patient")).startsWith("403");
		assertThat(outcomes.get("rejected: revoked")).startsWith("403");
		assertThat(outcomes.get("unavailable")).startsWith("503");
		assertThat((long) controls.get("versionIdsOnChain")).isEqualTo(p01.size());
		assertThat(controls.get("markerInStoredPlaintext")).isEqualTo(true);
		assertThat((long) controls.get("databaseCellsWithStudyPurpose")).isPositive();
		assertThat((long) controls.get("logLinesWithAnchoredRelease")).isPositive();
		assertThat((long) controls.get("debugLogLinesScanned")).isPositive();
		assertThat((int) controls.get("researchExportRecords")).isPositive();
		assertThat(failures).isEmpty();
	}
}
