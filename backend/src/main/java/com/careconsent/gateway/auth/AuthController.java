package com.careconsent.gateway.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.auth.ChallengeService.IssuedChallenge;
import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.SessionStore.IssuedSession;

import com.fasterxml.jackson.annotation.JsonInclude;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Wallet sign-in (FR-01, FR-02, NFR-03). See docs/backend-api.md for the request and response shapes.
 *
 * <ol>
 * <li>{@code POST /api/auth/challenge} — the client names the account and chain, and receives the exact
 * text to sign plus a {@code challengeToken} to keep.</li>
 * <li>The wallet signs {@code message} with {@code personal_sign}. Its private key stays in the wallet.</li>
 * <li>{@code POST /api/auth/verify} — the client returns nonce, message, signature and challenge token,
 * and receives a 30-minute bearer token and its role.</li>
 * </ol>
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

	private final ChallengeService challenges;

	private final SessionStore sessions;

	public AuthController(ChallengeService challenges, SessionStore sessions) {
		this.challenges = challenges;
		this.sessions = sessions;
	}

	public record ChallengeRequest(String address, Long chainId) {
	}

	public record ChallengeResponse(String message, String nonce, String domain, String uri, String address,
			long chainId, String issuedAt, String expiresAt, String challengeToken) {

		static ChallengeResponse of(IssuedChallenge c) {
			return new ChallengeResponse(c.message(), c.nonce(), c.domain(), c.uri(), ChallengeMessage.checksum(c.address()),
					c.chainId(), ChallengeMessage.isoTime(c.issuedAt()), ChallengeMessage.isoTime(c.expiresAt()),
					c.challengeToken());
		}
	}

	public record VerifyRequest(String nonce, String message, String signature, String challengeToken) {
	}

	/** The signed-in wallet. {@code token} and {@code tokenType} appear only in the answer to {@code /verify}. */
	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record SessionResponse(String token, String tokenType, String address, String role, long chainId,
			String signedInAt, String expiresAt) {

		static SessionResponse of(WalletSession s, String token) {
			return new SessionResponse(token, token == null ? null : "Bearer", ChallengeMessage.checksum(s.address()),
					s.role().wireName(), s.chainId(), ChallengeMessage.isoTime(s.signedInAt()),
					ChallengeMessage.isoTime(s.expiresAt()));
		}
	}

	@PostMapping("/challenge")
	public ChallengeResponse challenge(@RequestBody ChallengeRequest request,
			@RequestHeader(value = "Origin", required = false) String origin) {
		return ChallengeResponse.of(challenges.issue(request.address(), request.chainId(), origin));
	}

	@PostMapping("/verify")
	public SessionResponse verify(@RequestBody VerifyRequest request,
			@RequestHeader(value = "Origin", required = false) String origin) {
		if (isBlank(request.nonce()) || isBlank(request.message()) || isBlank(request.signature())
				|| isBlank(request.challengeToken())) {
			throw new ValidationFailedException("nonce, message, signature and challengeToken are required");
		}
		VerifiedWallet wallet = challenges.verify(request.nonce(), request.message(), request.signature(),
				request.challengeToken(), origin);
		IssuedSession issued = sessions.create(wallet);
		return SessionResponse.of(issued.session(), issued.token());
	}

	/** Who the bearer token belongs to; lets the client restore a session after a page reload. */
	@GetMapping("/session")
	public SessionResponse session(@AuthenticationPrincipal WalletSession session) {
		return SessionResponse.of(session, null);
	}

	/** Ends the session; the token stops working at once. */
	@PostMapping("/logout")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void logout(HttpServletRequest request) {
		sessions.revoke(BearerTokenFilter.bearerToken(request));
	}

	private static boolean isBlank(String value) {
		return value == null || value.isBlank();
	}
}
