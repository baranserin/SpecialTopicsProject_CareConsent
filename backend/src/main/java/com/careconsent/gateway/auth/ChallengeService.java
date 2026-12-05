package com.careconsent.gateway.auth;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * Issues and verifies wallet sign-in challenges (FR-02, NFR-03).
 *
 * <p>A challenge binds one account to the relying site (domain + URI), the development chain, a random
 * single-use nonce and a five-minute expiry. With it the client receives a {@code challengeToken}: a
 * random secret that is not part of the signed text and must be presented again at verification, so a
 * signed challenge can only be redeemed by the client session that requested it (TC-AUTH-002 A08).
 *
 * <p>Verification consumes the nonce first, so a challenge is spent even when the attempt fails. Then,
 * in order: the challenge token, the exact message text, the expiry ({@code now < expiresAt}), the
 * requesting origin, and the account recovered from the signature are checked. Any mismatch throws
 * {@link AuthenticationFailedException}; a valid signature from a wallet without a role throws
 * {@link UnsupportedAccountException}. Nothing is logged that would identify the person beyond a
 * shortened address.
 */
@Service
public class ChallengeService {

	private static final Logger log = LoggerFactory.getLogger(ChallengeService.class);

	private final AuthProperties auth;

	private final long chainId;

	private final Map<String, URI> allowedOrigins;

	private final URI defaultOrigin;

	private final RoleDirectory roles;

	private final Clock clock;

	private final SecureRandom random = new SecureRandom();

	private final ConcurrentHashMap<String, Pending> pending = new ConcurrentHashMap<>();

	@Autowired
	public ChallengeService(AuthProperties auth, CareConsentProperties properties, RoleDirectory roles) {
		this(auth, properties, roles, Clock.systemUTC());
	}

	ChallengeService(AuthProperties auth, CareConsentProperties properties, RoleDirectory roles, Clock clock) {
		this.auth = auth;
		this.chainId = properties.chain().chainId();
		this.roles = roles;
		this.clock = clock;
		Map<String, URI> origins = new java.util.HashMap<>();
		for (String origin : properties.cors().allowedOrigins()) {
			URI uri = parseOrigin(origin);
			origins.put(ChallengeMessage.originText(uri), uri);
		}
		this.allowedOrigins = Map.copyOf(origins);
		this.defaultOrigin = parseOrigin(auth.defaultOrigin());
		if (!allowedOrigins.containsKey(ChallengeMessage.originText(defaultOrigin))) {
			throw new IllegalStateException("careconsent.auth.default-origin must be one of careconsent.cors.allowed-origins");
		}
	}

	/** A challenge for the client to show in the wallet; {@code challengeToken} stays with the client. */
	public record IssuedChallenge(String message, String nonce, String domain, String uri, EvmAddress address,
			long chainId, Instant issuedAt, Instant expiresAt, String challengeToken) {
	}

	/** A wallet whose signature over a live challenge has been verified. */
	public record VerifiedWallet(EvmAddress address, Role role, long chainId) {
	}

	private record Pending(String message, EvmAddress address, URI origin, Instant expiresAt, byte[] tokenHash) {
	}

	/**
	 * @param addressText the account that will sign ({@code 0x} + 40 hex)
	 * @param requestedChainId the chain the wallet is on; only the configured chain (31337) is accepted
	 * @param originHeader the request's {@code Origin} header, or null for non-browser clients
	 */
	public IssuedChallenge issue(String addressText, Long requestedChainId, String originHeader) {
		EvmAddress address;
		try {
			address = EvmAddress.of(addressText);
		}
		catch (IllegalArgumentException ex) {
			throw new ValidationFailedException("address: must be 0x followed by 40 hex digits");
		}
		if (requestedChainId == null || requestedChainId != chainId) {
			throw new ValidationFailedException("chainId: only chain " + chainId + " is supported");
		}
		URI origin = resolveOrigin(originHeader);
		Instant issuedAt = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		Instant expiresAt = issuedAt.plus(auth.challengeTtl());
		reserveCapacity(issuedAt);

		String nonce = HexFormat.of().formatHex(randomBytes(16));
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes(32));
		String message = ChallengeMessage.build(origin, address, chainId, nonce, issuedAt, expiresAt);
		pending.put(nonce, new Pending(message, address, origin, expiresAt, sha256(token)));
		log.debug("Issued sign-in challenge for {}", address);
		return new IssuedChallenge(message, nonce, ChallengeMessage.domainOf(origin), ChallengeMessage.originText(origin),
				address, chainId, issuedAt, expiresAt, token);
	}

	/**
	 * Checks a signed challenge. The nonce is spent whatever the outcome.
	 *
	 * @throws AuthenticationFailedException if any binding does not hold
	 * @throws UnsupportedAccountException if the signer is genuine but has no role
	 */
	public VerifiedWallet verify(String nonce, String message, String signature, String challengeToken,
			String originHeader) {
		Pending challenge = nonce == null ? null : pending.remove(nonce);
		if (challenge == null) {
			throw fail("unknown or already used nonce");
		}
		if (challengeToken == null
				|| !MessageDigest.isEqual(challenge.tokenHash(), sha256(challengeToken))) {
			throw fail("challenge token does not match");
		}
		if (!challenge.message().equals(message)) {
			throw fail("message differs from the issued challenge");
		}
		if (!clock.instant().isBefore(challenge.expiresAt())) {
			throw fail("challenge expired");
		}
		URI origin;
		try {
			origin = resolveOrigin(originHeader);
		}
		catch (AuthenticationFailedException ex) {
			throw fail("origin is not allowed");
		}
		if (!ChallengeMessage.originText(origin).equals(ChallengeMessage.originText(challenge.origin()))) {
			throw fail("challenge was issued for another site");
		}
		EvmAddress signer = WalletSignatures.recoverSigner(challenge.message(), signature);
		if (!signer.equals(challenge.address())) {
			throw fail("signature belongs to another account");
		}
		Role role = roles.roleOf(signer).orElseThrow(() -> {
			log.info("Sign-in refused for {}: no role on this gateway", signer);
			return new UnsupportedAccountException();
		});
		log.info("Wallet {} signed in as {}", signer, role.wireName());
		return new VerifiedWallet(signer, role, chainId);
	}

	int pendingCount() {
		return pending.size();
	}

	private AuthenticationFailedException fail(String reason) {
		log.info("Sign-in refused: {}", reason);
		return new AuthenticationFailedException(reason);
	}

	private URI resolveOrigin(String originHeader) {
		if (originHeader == null || originHeader.isBlank()) {
			return defaultOrigin;
		}
		URI origin;
		try {
			origin = parseOrigin(originHeader);
		}
		catch (IllegalArgumentException ex) {
			throw new AuthenticationFailedException("origin is malformed");
		}
		URI allowed = allowedOrigins.get(ChallengeMessage.originText(origin));
		if (allowed == null) {
			throw new AuthenticationFailedException("origin is not allowed");
		}
		return allowed;
	}

	private void reserveCapacity(Instant now) {
		if (pending.size() < auth.maxPendingChallenges()) {
			return;
		}
		pending.values().removeIf(p -> !now.isBefore(p.expiresAt()));
		if (pending.size() >= auth.maxPendingChallenges()) {
			log.warn("Refusing new sign-in challenges: {} are pending", pending.size());
			throw new ChallengeCapacityException();
		}
	}

	private static URI parseOrigin(String text) {
		URI uri = URI.create(text.trim());
		if (uri.getScheme() == null || uri.getHost() == null
				|| !(uri.getScheme().equals("http") || uri.getScheme().equals("https"))
				|| (uri.getPath() != null && !uri.getPath().isEmpty() && !uri.getPath().equals("/"))
				|| uri.getQuery() != null || uri.getFragment() != null || uri.getUserInfo() != null) {
			throw new IllegalArgumentException("not an http(s) origin");
		}
		return uri;
	}

	private byte[] randomBytes(int length) {
		byte[] bytes = new byte[length];
		random.nextBytes(bytes);
		return bytes;
	}

	static byte[] sha256(String text) {
		try {
			return MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
		}
		catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
	}
}
