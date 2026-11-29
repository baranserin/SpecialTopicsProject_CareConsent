package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Runs against the real two-node private network started with {@code scripts/ipfs/private-ipfs.*}.
 * Off by default; run with {@code ./mvnw test -Dgroups=ipfs -DexcludedGroups=}.
 */
@Tag("ipfs")
class PrivateIpfsIntegrationTest {

	private static final String NODE_A = env("CC_IPFS_NODE_A_API", "http://127.0.0.1:5001");

	private static final String NODE_B = env("CC_IPFS_NODE_B_API", "http://127.0.0.1:5002");

	private final IpfsClient a = new IpfsClient("node-a", NODE_A, Duration.ofSeconds(2), Duration.ofSeconds(30));

	private final IpfsClient b = new IpfsClient("node-b", NODE_B, Duration.ofSeconds(2), Duration.ofSeconds(30));

	private final EncryptedObjectStore store = new EncryptedObjectStore(a, b);

	private final List<Cid> stored = new ArrayList<>();

	private static String env(String name, String fallback) {
		String value = System.getenv(name);
		return value == null || value.isBlank() ? fallback : value;
	}

	@AfterEach
	void unpinTestObjects() {
		stored.forEach(cid -> {
			a.unpinQuietly(cid);
			b.unpinQuietly(cid);
		});
	}

	@Test
	void anEncryptedEnvelopeRoundTripsThroughBothPrivateNodes() {
		byte[] plaintext = new byte[200_000];
		new SecureRandom().nextBytes(plaintext);
		Bytes32 versionId = OpaqueIds.newVersionId();
		AesGcmCipher cipher = new AesGcmCipher();

		try (DataKey key = DataKey.generate(new SecureRandom())) {
			byte[] envelope = cipher.encryptEnvelope(key, versionId, plaintext);
			Bytes32 digest = Digests.sha256(envelope);

			Cid cid = store.put(envelope);
			stored.add(cid);

			assertThat(store.isPinnedOnBothNodes(cid)).isTrue();
			byte[] fromA = a.cat(cid, envelope.length);
			byte[] fromB = b.cat(cid, envelope.length);
			assertThat(Digests.sha256(fromA)).isEqualTo(digest);
			assertThat(Digests.sha256(fromB)).isEqualTo(digest);
			assertThat(cipher.decryptEnvelope(key, versionId, store.get(cid))).isEqualTo(plaintext);
		}
	}

	@Test
	void theSameEnvelopeStoredTwiceKeepsOneCid() {
		try (DataKey key = DataKey.generate(new SecureRandom())) {
			byte[] envelope = new AesGcmCipher().encryptEnvelope(key, OpaqueIds.newVersionId(),
					"synthetic".getBytes(StandardCharsets.UTF_8));
			Cid first = store.put(envelope);
			stored.add(first);
			assertThat(store.put(envelope)).isEqualTo(first);
		}
	}

	@Test
	void theNodesOnlyKnowEachOther() throws IOException, InterruptedException {
		JsonMapper json = JsonMapper.builder().build();
		for (String node : List.of(NODE_A, NODE_B)) {
			JsonNode bootstrap = json.readTree(rpc(node, "bootstrap/list"));
			assertThat(bootstrap.path("Peers").isEmpty()).as("no bootstrap peers on %s", node).isTrue();

			JsonNode peers = json.readTree(rpc(node, "swarm/peers"));
			assertThat(peers.path("Peers")).hasSize(1);
			assertThat(peers.path("Peers").get(0).path("Addr").asString()).startsWith("/ip4/127.0.0.1/tcp/400");
		}
	}

	private static String rpc(String node, String command) throws IOException, InterruptedException {
		HttpRequest request = HttpRequest.newBuilder(URI.create(node + "/api/v0/" + command))
				.POST(HttpRequest.BodyPublishers.noBody()).timeout(Duration.ofSeconds(5)).build();
		return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString()).body();
	}
}
