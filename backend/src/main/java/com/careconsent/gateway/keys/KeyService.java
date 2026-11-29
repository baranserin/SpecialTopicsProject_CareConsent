package com.careconsent.gateway.keys;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFileAttributeView;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.SecureRandom;
import java.util.Arrays;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;

import jakarta.annotation.PreDestroy;

/**
 * Generates a fresh 256-bit data key (DEK) for every record version and wraps it under the
 * key-encryption key (KEK) with AES-256-GCM (NFR-04, decision D8).
 *
 * <p>The KEK is a 32-byte file at {@code careconsent.keys.kek-path}, outside the repository. It is
 * loaded on first use, so the gateway can start (and report health) without it, but every key
 * operation fails closed with {@link KeyServiceException} until a KEK is available. Only the
 * {@code dev} profile ({@code generate-if-missing: true}) may create a missing KEK.
 *
 * <p>The wrap binds the DEK to its {@code versionId} as AAD, so a wrapped key copied onto another
 * version's manifest entry does not unwrap.
 *
 * <p>Callers own the returned {@link DataKey}s and must close them (try-with-resources) right after
 * use, which zeroes the key bytes.
 */
@Service
public class KeyService {

	private static final Logger log = LoggerFactory.getLogger(KeyService.class);

	private final CareConsentProperties.Keys config;

	private final AesGcmCipher cipher;

	private final SecureRandom random = new SecureRandom();

	private volatile DataKey kek;

	@Autowired
	public KeyService(CareConsentProperties properties, AesGcmCipher cipher) {
		this(properties.keys(), cipher);
	}

	KeyService(CareConsentProperties.Keys config, AesGcmCipher cipher) {
		this.config = config != null ? config : new CareConsentProperties.Keys(null, false);
		this.cipher = cipher;
	}

	/** A new random DEK for one record version. */
	public DataKey generateDek() {
		return DataKey.generate(random);
	}

	/** Encrypts {@code dek} under the KEK, bound to {@code versionId}. */
	public WrappedKey wrap(Bytes32 versionId, DataKey dek) {
		byte[] aad = requireVersionId(versionId);
		byte[] raw = dek.copyMaterial();
		try {
			return WrappedKey.of(cipher.seal(kek(), aad, raw));
		}
		finally {
			Arrays.fill(raw, (byte) 0);
		}
	}

	/**
	 * Recovers the DEK of {@code versionId}.
	 *
	 * @throws IntegrityException if the wrapped key was altered, belongs to another version or was
	 *         wrapped under another KEK
	 * @throws KeyServiceException if no KEK is available
	 */
	public DataKey unwrap(Bytes32 versionId, WrappedKey wrapped) {
		byte[] aad = requireVersionId(versionId);
		byte[] raw = cipher.open(kek(), aad, wrapped.sealed());
		try {
			return DataKey.copyOf(raw);
		}
		finally {
			Arrays.fill(raw, (byte) 0);
		}
	}

	private static byte[] requireVersionId(Bytes32 versionId) {
		if (versionId == null) {
			throw new IllegalArgumentException("versionId is required");
		}
		return versionId.requireNonZero().toBytes();
	}

	private DataKey kek() {
		DataKey current = kek;
		if (current == null) {
			synchronized (this) {
				current = kek;
				if (current == null) {
					current = loadKek();
					kek = current;
				}
			}
		}
		return current;
	}

	private DataKey loadKek() {
		Path path = kekPath();
		if (Files.notExists(path)) {
			if (!config.generateIfMissing()) {
				throw new KeyServiceException("KEK file not found; set CC_KEK_PATH to an existing key file");
			}
			createKek(path);
		}
		byte[] bytes;
		try {
			bytes = Files.readAllBytes(path);
		}
		catch (IOException ex) {
			throw new KeyServiceException("KEK file cannot be read");
		}
		try {
			if (bytes.length != DataKey.LENGTH) {
				throw new KeyServiceException("KEK file must contain exactly 32 bytes");
			}
			return DataKey.copyOf(bytes);
		}
		finally {
			Arrays.fill(bytes, (byte) 0);
		}
	}

	private Path kekPath() {
		String configured = config.kekPath();
		if (configured == null || configured.isBlank()) {
			throw new KeyServiceException("KEK path is not configured (CC_KEK_PATH)");
		}
		try {
			return Path.of(configured).toAbsolutePath();
		}
		catch (InvalidPathException ex) {
			throw new KeyServiceException("KEK path is not a valid path");
		}
	}

	private void createKek(Path path) {
		byte[] fresh = new byte[DataKey.LENGTH];
		random.nextBytes(fresh);
		try {
			if (path.getParent() != null) {
				Files.createDirectories(path.getParent());
			}
			Files.write(path, fresh, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
			restrictToOwner(path);
			log.warn("Generated a new development KEK; records encrypted under it are lost if it is deleted");
		}
		catch (FileAlreadyExistsException ex) {
			// Another thread or process created it first; use that one.
		}
		catch (IOException ex) {
			throw new KeyServiceException("development KEK could not be created");
		}
		finally {
			Arrays.fill(fresh, (byte) 0);
		}
	}

	private static void restrictToOwner(Path path) throws IOException {
		PosixFileAttributeView posix = Files.getFileAttributeView(path, PosixFileAttributeView.class);
		if (posix != null) {
			posix.setPermissions(PosixFilePermissions.fromString("rw-------"));
		}
		// On Windows the file inherits the ACL of backend/data/ (the user's profile); see README.
	}

	@PreDestroy
	void destroy() {
		DataKey current = kek;
		if (current != null) {
			current.close();
		}
	}
}
