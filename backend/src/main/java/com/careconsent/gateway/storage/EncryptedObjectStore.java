package com.careconsent.gateway.storage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.crypto.EnvelopeCodec;
import com.careconsent.gateway.crypto.IntegrityException;

/**
 * Stores encrypted record envelopes on the two private IPFS nodes (FR-07, decision D10).
 *
 * <ul>
 * <li>{@link #put} accepts only well-formed CCE1 envelopes, so plaintext can never reach IPFS by
 * mistake. It adds the envelope on node A and pins it on node B, which fetches it over the private
 * network. The store succeeds only when both pins are confirmed; otherwise it rolls back the first
 * pin and fails closed.</li>
 * <li>{@link #get} reads from node A and falls back to node B. It checks the envelope layout but
 * does not decrypt; the digest check against the manifest and the chain happens before decryption in
 * the storage pipeline (decision D6).</li>
 * </ul>
 *
 * <p>The returned {@link Cid} belongs in the protected manifest only: never on chain, in an API
 * response or in a log line.
 */
@Service
public class EncryptedObjectStore {

	private static final Logger log = LoggerFactory.getLogger(EncryptedObjectStore.class);

	private final IpfsClient nodeA;

	private final IpfsClient nodeB;

	@Autowired
	public EncryptedObjectStore(CareConsentProperties properties) {
		this(client("node-a", properties.ipfs().nodeAApiUrl(), properties.ipfs()),
				client("node-b", properties.ipfs().nodeBApiUrl(), properties.ipfs()));
	}

	EncryptedObjectStore(IpfsClient nodeA, IpfsClient nodeB) {
		this.nodeA = nodeA;
		this.nodeB = nodeB;
	}

	private static IpfsClient client(String name, String url, CareConsentProperties.Ipfs ipfs) {
		return new IpfsClient(name, url, ipfs.connectTimeout(), ipfs.requestTimeout());
	}

	/**
	 * Pins {@code envelope} on both nodes and returns its CID.
	 *
	 * @throws IllegalArgumentException if {@code envelope} is not a CCE1 envelope
	 * @throws StorageUnavailableException if either node cannot confirm the pin
	 */
	public Cid put(byte[] envelope) {
		try {
			EnvelopeCodec.decode(envelope);
		}
		catch (IntegrityException ex) {
			throw new IllegalArgumentException("only CCE1 envelopes can be stored");
		}
		Cid cid = nodeA.add(envelope);
		try {
			nodeB.pin(cid);
		}
		catch (StorageUnavailableException ex) {
			nodeA.unpinQuietly(cid);
			throw ex;
		}
		log.debug("Stored an envelope of {} bytes on both IPFS nodes", envelope.length);
		return cid;
	}

	/**
	 * Returns the stored envelope bytes, from node A or, if A is unavailable, from node B.
	 *
	 * @throws IntegrityException if what the nodes return is not a CCE1 envelope
	 * @throws StorageUnavailableException if neither node can return it
	 */
	public byte[] get(Cid cid) {
		byte[] bytes;
		try {
			bytes = nodeA.cat(cid, EnvelopeCodec.MAX_LENGTH);
		}
		catch (StorageUnavailableException first) {
			log.warn("IPFS node-a could not return an envelope; trying node-b");
			bytes = nodeB.cat(cid, EnvelopeCodec.MAX_LENGTH);
		}
		EnvelopeCodec.decode(bytes);
		return bytes;
	}

	/**
	 * Best-effort removal of both pins, used when a store cannot be completed after the envelope was
	 * pinned (for example the manifest write failed). Never throws; an object left behind is ciphertext
	 * nobody holds a key reference for.
	 */
	public void discardQuietly(Cid cid) {
		nodeA.unpinQuietly(cid);
		nodeB.unpinQuietly(cid);
	}

	/** True iff both nodes still hold a recursive pin for {@code cid}. */
	public boolean isPinnedOnBothNodes(Cid cid) {
		return nodeA.isPinned(cid) && nodeB.isPinned(cid);
	}
}
