package com.careconsent.gateway.acceptance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;

import com.careconsent.gateway.chain.AnvilTestChain;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.ids.Bytes32;

import tools.jackson.databind.JsonNode;

/**
 * TC-PERF-001 (O4, NFR-08): the 100 requests PERF-001…PERF-100 of the acceptance manifest's
 * {@code performanceWorkload}, sent one at a time over real HTTP to the gateway on the real stack. Each timing
 * runs on a monotonic client clock from submission to the complete response, which is sent only after the
 * release receipt was mined on Anvil. Import, registration, grant and one warm-up request per template are
 * outside the sample. Raw timings go to {@code target/acceptance/tc-perf-001.csv}.
 *
 * <p>The gateway API takes {@code windowEnd} only (decision K2): the window is always the year before it. For
 * PERF-xxx rows on T4/T5, whose manifest parameters name a two-month window (QF09, QF10), the request
 * therefore sends the same {@code windowEnd} and the gateway queries the year before; that deviation is
 * recorded per row.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PerformanceAcceptanceTest extends LiveStackSupport {

	AnvilTestChain chain;

	final Map<Bytes32, String> labels = new HashMap<>();

	Bytes32 grantId;

	@BeforeAll
	void setUp() {
		chain = new AnvilTestChain();
		chain.fund(PERF_P01.address());
		List<Imported> imported = importAndRegister(chain, PERF_P01, readJson(REPO.resolve("semantic/fixtures/valid/p01.fhir.json")));
		imported.forEach(v -> labels.put(v.versionId(), v.label()));
		// "P01-full-Treatment": every P01 version, Treatment purpose, to the clinician.
		grantId = grant(chain, PERF_P01, CLINICIAN, Purpose.TREATMENT, imported.stream().map(Imported::versionId).toList());
	}

	@AfterAll
	void close() {
		if (chain != null) {
			chain.close();
		}
	}

	List<String> rowLabels(JsonNode body) {
		List<String> out = new ArrayList<>();
		for (JsonNode row : body.path("rows")) {
			out.add(labels.get(Bytes32.fromHex(row.get("version").asString())));
		}
		return out;
	}

	@Test
	void tcPerf001_hundredAuthorisedQueriesWithAnchoredReceipts() {
		JsonNode manifestJson = readJson(REPO.resolve("acceptance/fixtures/manifest.json"));
		Map<String, List<String>> expected = new HashMap<>();
		for (JsonNode qf : manifestJson.get("queryFixtures")) {
			List<String> rows = new ArrayList<>();
			qf.get("expected").forEach(e -> rows.add(e.asString()));
			expected.put(qf.get("id").asString(), rows);
		}
		List<JsonNode> workload = new ArrayList<>();
		manifestJson.get("performanceWorkload").forEach(workload::add);
		assertThat(workload).hasSize(100);

		// Warm-up, outside the sample: one request per template.
		List<Map<String, Object>> warmUp = new ArrayList<>();
		for (String t : List.of("T1", "T2", "T3", "T4", "T5")) {
			Exchange ex = query(t, CLINICIAN, grantId, PERF_P01, t.equals("T2") || t.equals("T3") ? null : "2026-12-01T00:00:00Z");
			warmUp.add(Map.of("template", t, "status", ex.status(), "ms", ex.millis()));
		}

		List<Map<String, Object>> rows = new ArrayList<>();
		Map<String, List<String>> resultByTemplate = new HashMap<>();
		boolean stable = true;
		for (JsonNode item : workload) {
			String template = item.get("template").asString();
			JsonNode params = item.get("parameters");
			String windowEnd = params.has("windowEnd") ? params.get("windowEnd").asString() : null;
			Exchange ex = query(template, CLINICIAN, grantId, PERF_P01, windowEnd);
			JsonNode body = ex.status() == 200 ? ex.json() : null;
			List<String> got = body == null ? List.of() : rowLabels(body);
			String fixture = item.get("expectedFixture").asString();
			boolean windowAsManifest = !params.has("windowStart") || body != null
					&& params.get("windowStart").asString().equals(body.path("window").path("start").asString());
			Boolean matchesFixture = windowAsManifest
					? body != null && got.stream().sorted().toList().equals(expected.get(fixture).stream().sorted().toList())
					: null;
			List<String> previous = resultByTemplate.putIfAbsent(template, got);
			stable &= previous == null || previous.equals(got);

			Map<String, Object> row = new LinkedHashMap<>();
			row.put("id", item.get("id").asString());
			row.put("cycle", item.get("cycle").asInt());
			row.put("template", template);
			row.put("expectedFixture", fixture);
			row.put("status", ex.status());
			row.put("code", ex.code());
			row.put("rows", got.size());
			row.put("matchesFixture", matchesFixture == null ? "n/a (API window " + (body == null ? "?" : body.path("window").path("start").asString()) + ")" : matchesFixture);
			row.put("ms", ex.millis());
			row.put("releaseId", body == null ? "" : body.path("releaseId").asString());
			row.put("anchorBlock", body == null ? -1 : body.path("receipt").path("anchorBlock").asLong());
			row.put("transactionHash", body == null ? "" : body.path("receipt").path("transactionHash").asString());
			rows.add(row);
		}

		List<Double> sorted = rows.stream().map(r -> (Double) r.get("ms")).sorted().toList();
		int rank = (int) Math.ceil(0.95 * sorted.size());
		double p95 = sorted.get(rank - 1);
		long complete = rows.stream().filter(r -> (int) r.get("status") == 200).count();
		long anchored = rows.stream().filter(r -> (long) r.get("anchorBlock") > 0).count();

		StringBuilder csv = new StringBuilder(String.join(",", rows.get(0).keySet())).append('\n');
		for (Map<String, Object> r : rows) {
			csv.append(r.values().stream().map(String::valueOf).collect(Collectors.joining(","))).append('\n');
		}
		writeText("tc-perf-001.csv", csv.toString());

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("testCase", "TC-PERF-001");
		result.put("environment", environment(chain));
		result.put("policy", Map.of("concurrency", 1, "client", "java.net.http.HttpClient over loopback, System.nanoTime",
				"warmUp", "one request per template before the sample, excluded", "excluded", "import, registration, grant",
				"chainMining", "Anvil automine", "gatewayReceiptPoll", "250ms (shipped default, not tuned)"));
		result.put("warmUp", warmUp);
		result.put("requests", rows.size());
		result.put("complete", complete);
		result.put("receiptsAnchored", anchored);
		result.put("resultsStablePerTemplate", stable);
		result.put("fixtureMatches", rows.stream().filter(r -> Boolean.TRUE.equals(r.get("matchesFixture"))).count());
		result.put("fixtureNotComparable", rows.stream().filter(r -> r.get("matchesFixture") instanceof String).count());
		result.put("minMs", sorted.get(0));
		result.put("medianMs", (sorted.get(49) + sorted.get(50)) / 2);
		result.put("meanMs", sorted.stream().mapToDouble(Double::doubleValue).average().orElse(0));
		result.put("p95Rank", rank);
		result.put("p95Ms", p95);
		result.put("maxMs", sorted.get(sorted.size() - 1));
		result.put("thresholdMs", 3000);
		write("tc-perf-001.json", result);

		assertThat(complete).isEqualTo(100);
		assertThat(anchored).isEqualTo(100);
		assertThat(stable).isTrue();
		assertThat(rows).filteredOn(r -> r.get("matchesFixture") instanceof Boolean)
				.allSatisfy(r -> assertThat(r.get("matchesFixture")).as(r.toString()).isEqualTo(true));
		assertThat(p95).isLessThanOrEqualTo(3000.0);
	}
}
