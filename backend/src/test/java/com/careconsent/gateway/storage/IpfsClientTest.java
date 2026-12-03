package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.careconsent.gateway.crypto.IntegrityException;

class IpfsClientTest {

	private static final byte[] DATA = "CCE1\u0001opaque-ciphertext".getBytes(StandardCharsets.ISO_8859_1);

	private FakeKuboNode node;

	private IpfsClient client;

	@BeforeEach
	void start() throws IOException {
		node = new FakeKuboNode();
		client = new IpfsClient("node-a", node.apiUrl(), Duration.ofSeconds(1), Duration.ofSeconds(1));
	}

	@AfterEach
	void stop() {
		node.close();
	}

	@Test
	void addPostsAMultipartFileAndPinsItAsCidV1() {
		Cid cid = client.add(DATA);

		assertThat(cid.value()).isEqualTo(FakeKuboNode.cidFor(DATA)).startsWith("b");
		assertThat(node.calls).singleElement().asString()
				.startsWith("POST add")
				.contains("pin=true").contains("cid-version=1").contains("raw-leaves=true");
		assertThat(node.lastContentType).startsWith("multipart/form-data; boundary=");
		assertThat(node.pins).contains(cid.value());
		assertThat(node.local.get(cid.value())).isEqualTo(DATA);
	}

	@Test
	void catReturnsTheExactBytes() {
		Cid cid = client.add(DATA);
		assertThat(client.cat(cid, 1024)).isEqualTo(DATA);
	}

	@Test
	void catRefusesObjectsLargerThanAnEnvelope() {
		Cid cid = client.add(new byte[2048]);
		assertThatThrownBy(() -> client.cat(cid, 1024)).isInstanceOf(IntegrityException.class);
	}

	@Test
	void pinAndPinLsReportTheTruth() {
		Cid cid = client.add(DATA);
		Cid other = Cid.of(FakeKuboNode.cidFor(new byte[] { 9 }));

		assertThat(client.isPinned(cid)).isTrue();
		assertThat(client.isPinned(other)).isFalse();

		client.unpinQuietly(cid);
		assertThat(client.isPinned(cid)).isFalse();
		client.pin(cid);
		assertThat(client.isPinned(cid)).isTrue();
	}

	@Test
	void anUnconfirmedPinIsAFailure() {
		Cid cid = client.add(DATA);
		node.fault.set(FakeKuboNode.Fault.WRONG_PIN);
		assertThatThrownBy(() -> client.pin(cid)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageContaining("did not confirm");
	}

	@Test
	void nodeErrorsBecomeUnavailableWithoutEchoingTheCid() {
		Cid cid = client.add(DATA);
		node.fault.set(FakeKuboNode.Fault.ERROR_500);

		assertThatThrownBy(() -> client.add(DATA)).isInstanceOf(StorageUnavailableException.class);
		assertThatThrownBy(() -> client.cat(cid, 1024)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageNotContaining(cid.value());
		assertThatThrownBy(() -> client.pin(cid)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageNotContaining(cid.value());
		assertThatThrownBy(() -> client.isPinned(cid)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageNotContaining(cid.value());
	}

	@Test
	void slowNodesTimeOut() {
		node.fault.set(FakeKuboNode.Fault.SLOW);
		assertThatThrownBy(() -> client.add(DATA)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageContaining("timed out");
	}

	@Test
	void unreadableOrMalformedAnswersAreRejected() {
		node.fault.set(FakeKuboNode.Fault.GARBAGE_JSON);
		assertThatThrownBy(() -> client.add(DATA)).isInstanceOf(StorageUnavailableException.class);
		node.fault.set(FakeKuboNode.Fault.BAD_CID);
		assertThatThrownBy(() -> client.add(DATA)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageContaining("unexpected");
	}

	@Test
	void anUnreachableNodeIsUnavailable() throws IOException {
		int closedPort;
		try (ServerSocket socket = new ServerSocket(0)) {
			closedPort = socket.getLocalPort();
		}
		IpfsClient down = new IpfsClient("node-b", "http://127.0.0.1:" + closedPort, Duration.ofMillis(500),
				Duration.ofSeconds(1));
		assertThatThrownBy(() -> down.add(DATA)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageContaining("node-b");
	}

	@Test
	void cidsNeverPrintThemselves() {
		Cid cid = client.add(DATA);
		assertThat(cid.toString()).isEqualTo("<cid>");
		assertThatThrownBy(() -> Cid.of("not-a-cid")).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new IpfsClient("x", " ", null, null)).isInstanceOf(IllegalArgumentException.class);
	}
}
