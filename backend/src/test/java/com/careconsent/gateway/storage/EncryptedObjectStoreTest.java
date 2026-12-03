package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.OpaqueIds;

class EncryptedObjectStoreTest {

	private FakeKuboNode a;

	private FakeKuboNode b;

	private EncryptedObjectStore store;

	private byte[] envelope;

	@BeforeEach
	void start() throws IOException {
		FakeKuboNode.NETWORK.clear();
		a = new FakeKuboNode();
		b = new FakeKuboNode();
		store = new EncryptedObjectStore(client("node-a", a), client("node-b", b));
		try (DataKey key = DataKey.generate(new SecureRandom())) {
			envelope = new AesGcmCipher().encryptEnvelope(key, OpaqueIds.newVersionId(),
					"{\"fhirResource\":\"synthetic\"}".getBytes(StandardCharsets.UTF_8));
		}
	}

	@AfterEach
	void stop() {
		a.close();
		b.close();
	}

	private static IpfsClient client(String name, FakeKuboNode node) {
		return new IpfsClient(name, node.apiUrl(), Duration.ofMillis(500), Duration.ofSeconds(1));
	}

	@Test
	void putPinsTheEnvelopeOnBothNodes() {
		Cid cid = store.put(envelope);

		assertThat(a.pins).containsExactly(cid.value());
		assertThat(b.pins).containsExactly(cid.value());
		assertThat(b.local.get(cid.value())).isEqualTo(envelope);
		assertThat(store.isPinnedOnBothNodes(cid)).isTrue();
	}

	@Test
	void getReturnsTheExactEnvelope() {
		Cid cid = store.put(envelope);
		assertThat(store.get(cid)).isEqualTo(envelope);
	}

	@Test
	void refusesAnythingThatIsNotAnEnvelope() {
		byte[] plaintext = "{\"resourceType\":\"Observation\",\"note\":\"synthetic\"}".getBytes(StandardCharsets.UTF_8);

		assertThatThrownBy(() -> store.put(plaintext)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> store.put(new byte[0])).isInstanceOf(IllegalArgumentException.class);
		assertThat(a.calls).isEmpty();
		assertThat(b.calls).isEmpty();
	}

	@Test
	void aFailedSecondPinRollsBackTheFirstAndFailsClosed() {
		b.fault.set(FakeKuboNode.Fault.ERROR_500);

		assertThatThrownBy(() -> store.put(envelope)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageContaining("node-b");
		assertThat(a.pins).isEmpty();
		assertThat(a.operations()).containsExactly("add", "pin/rm");
	}

	@Test
	void anUnreachableSecondNodeAlsoFailsClosed() {
		b.close();
		assertThatThrownBy(() -> store.put(envelope)).isInstanceOf(StorageUnavailableException.class);
		assertThat(a.pins).isEmpty();
	}

	@Test
	void anUnavailableFirstNodeStopsTheStore() {
		a.fault.set(FakeKuboNode.Fault.ERROR_500);
		assertThatThrownBy(() -> store.put(envelope)).isInstanceOf(StorageUnavailableException.class)
				.hasMessageContaining("node-a");
		assertThat(b.calls).isEmpty();
	}

	@Test
	void getFallsBackToTheSecondNode() {
		Cid cid = store.put(envelope);
		a.close();
		assertThat(store.get(cid)).isEqualTo(envelope);
	}

	@Test
	void getFailsClosedWhenBothNodesAreDown() {
		Cid cid = store.put(envelope);
		a.close();
		b.close();
		assertThatThrownBy(() -> store.get(cid)).isInstanceOf(StorageUnavailableException.class);
	}

	@Test
	void getRejectsAStoredObjectThatIsNotAnEnvelope() {
		Cid cid = Cid.of(FakeKuboNode.cidFor(new byte[] { 7 }));
		FakeKuboNode.NETWORK.put(cid.value(), "plain text".getBytes(StandardCharsets.UTF_8));
		assertThatThrownBy(() -> store.get(cid)).isInstanceOf(IntegrityException.class);
	}

	@Test
	void pinStatusReflectsEachNode() {
		Cid cid = store.put(envelope);
		b.pins.clear();
		assertThat(store.isPinnedOnBothNodes(cid)).isFalse();
	}
}
