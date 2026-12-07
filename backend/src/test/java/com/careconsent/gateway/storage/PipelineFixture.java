package com.careconsent.gateway.storage;

import java.io.IOException;
import java.nio.file.Path;
import java.time.Duration;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.manifest.StorageManifestRepository;

/**
 * A complete storage pipeline over two fake Kubo nodes, an in-memory manifest database and a
 * throw-away KEK, so tests exercise the real crypto, key, IPFS-client and manifest code.
 */
public final class PipelineFixture implements AutoCloseable {

	/** Anvil accounts #2 and #3: public development addresses standing in for two patients. */
	public static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	public static final EvmAddress OTHER_PATIENT = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906");

	final FakeKuboNode nodeA;

	final FakeKuboNode nodeB;

	final EmbeddedDatabase db;

	public final JdbcClient jdbc;

	public final StorageManifestRepository manifest;

	public final KeyService keys;

	final AesGcmCipher cipher = new AesGcmCipher();

	final EncryptedObjectStore objects;

	public final FakeAnchors anchors;

	public final StoragePipeline pipeline;

	public PipelineFixture(Path kekPath) throws IOException {
		FakeKuboNode.NETWORK.clear();
		nodeA = new FakeKuboNode();
		nodeB = new FakeKuboNode();
		db = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2)
				.addScript("schema.sql").build();
		jdbc = JdbcClient.create(db);
		manifest = new StorageManifestRepository(jdbc);
		keys = keyService(kekPath, true);
		objects = new EncryptedObjectStore(client("node-a", nodeA), client("node-b", nodeB));
		anchors = new FakeAnchors(manifest);
		pipeline = new StoragePipeline(keys, cipher, objects, manifest, anchors);
	}

	static KeyService keyService(Path kekPath, boolean generateIfMissing) {
		return new KeyService(new CareConsentProperties(null, null,
				new CareConsentProperties.Keys(kekPath.toString(), generateIfMissing), null), new AesGcmCipher());
	}

	private static IpfsClient client(String name, FakeKuboNode node) {
		return new IpfsClient(name, node.apiUrl(), Duration.ofMillis(500), Duration.ofSeconds(1));
	}

	/** Replaces the stored bytes of {@code cid} everywhere the fake network keeps them. */
	void replaceObject(String cid, byte[] bytes) {
		FakeKuboNode.NETWORK.put(cid, bytes);
		nodeA.local.put(cid, bytes);
		nodeB.local.put(cid, bytes);
	}

	/** How many distinct objects were ever pinned on the fake private network. */
	public int pinnedObjects() {
		return FakeKuboNode.NETWORK.size();
	}

	@Override
	public void close() {
		nodeA.close();
		nodeB.close();
		db.shutdown();
	}
}
