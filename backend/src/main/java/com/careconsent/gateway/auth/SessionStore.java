package com.careconsent.gateway.auth;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;

/**
 * Server-side sessions behind opaque bearer tokens.
 *
 * <p>A token is 32 random bytes (base64url). Only its SHA-256 is stored, so the store's contents cannot be
 * replayed as tokens. Sessions live {@code careconsent.auth.session-ttl} (30 minutes) and are not
 * extended; signing out or restarting the gateway ends them. Nothing here is persisted.
 */
@Component
public class SessionStore {

	private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_-]{43}");

	private final AuthProperties auth;

	private final Clock clock;

	private final SecureRandom random = new SecureRandom();

	private final ConcurrentHashMap<String, WalletSession> sessions = new ConcurrentHashMap<>();

	@Autowired
	public SessionStore(AuthProperties auth) {
		this(auth, Clock.systemUTC());
	}

	SessionStore(AuthProperties auth, Clock clock) {
		this.auth = auth;
		this.clock = clock;
	}

	/** A new session and the bearer token for it. The token is returned to the client once and never logged. */
	public record IssuedSession(String token, WalletSession session) {

		@Override
		public String toString() {
			return "IssuedSession[token=<redacted>, session=" + session + "]";
		}
	}

	public IssuedSession create(VerifiedWallet wallet) {
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		sessions.values().removeIf(s -> !now.isBefore(s.expiresAt()));
		WalletSession session = new WalletSession(wallet.address(), wallet.role(), wallet.chainId(), now,
				now.plus(auth.sessionTtl()));
		byte[] bytes = new byte[32];
		random.nextBytes(bytes);
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
		sessions.put(key(token), session);
		return new IssuedSession(token, session);
	}

	/** The live session for {@code token}; empty for unknown, malformed, revoked or expired tokens. */
	public Optional<WalletSession> find(String token) {
		if (token == null || !TOKEN.matcher(token).matches()) {
			return Optional.empty();
		}
		String key = key(token);
		WalletSession session = sessions.get(key);
		if (session == null) {
			return Optional.empty();
		}
		if (!clock.instant().isBefore(session.expiresAt())) {
			sessions.remove(key, session);
			return Optional.empty();
		}
		return Optional.of(session);
	}

	public void revoke(String token) {
		if (token != null && TOKEN.matcher(token).matches()) {
			sessions.remove(key(token));
		}
	}

	int size() {
		return sessions.size();
	}

	private static String key(String token) {
		return HexFormat.of().formatHex(ChallengeService.sha256(token));
	}
}
