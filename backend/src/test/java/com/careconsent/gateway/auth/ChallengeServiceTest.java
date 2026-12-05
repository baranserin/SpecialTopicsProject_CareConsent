package com.careconsent.gateway.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.web3j.crypto.Credentials;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.auth.ChallengeService.IssuedChallenge;
import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.config.CareConsentProperties;

class ChallengeServiceTest {

	static final String SITE = "http://localhost:5173";

	static final String OTHER_SITE = "http://localhost:4173";

	final MutableClock clock = new MutableClock(Instant.parse("2026-12-05T20:30:00Z"));

	ChallengeService service = newService(10);

	ChallengeService newService(int maxPending) {
		AuthProperties auth = new AuthProperties(Duration.ofMinutes(5), Duration.ofMinutes(30), maxPending, SITE,
				Map.of(TestWallets.PATIENT.getAddress(), Role.PATIENT, TestWallets.CLINICIAN.getAddress(), Role.CLINICIAN,
						TestWallets.RESEARCHER.getAddress(), Role.RESEARCHER));
		CareConsentProperties properties = new CareConsentProperties(
				new CareConsentProperties.Chain(null, 31337, null, null, null, null, null, null, null), null, null,
				new CareConsentProperties.Cors(List.of(SITE, OTHER_SITE)));
		return new ChallengeService(auth, properties, new RoleDirectory(auth), clock);
	}

	IssuedChallenge issue(Credentials wallet) {
		return service.issue(wallet.getAddress(), 31337L, SITE);
	}

	VerifiedWallet signAndVerify(IssuedChallenge c, Credentials signer) {
		return service.verify(c.nonce(), c.message(), TestWallets.sign(signer, c.message()), c.challengeToken(), SITE);
	}

	@Test
	void issuesAChallengeBoundToSiteAccountChainNonceAndExpiry() {
		IssuedChallenge c = issue(TestWallets.PATIENT);

		assertThat(c.domain()).isEqualTo("localhost:5173");
		assertThat(c.uri()).isEqualTo(SITE);
		assertThat(c.chainId()).isEqualTo(31337);
		assertThat(c.nonce()).matches("[0-9a-f]{32}");
		assertThat(c.challengeToken()).matches("[A-Za-z0-9_-]{43}");
		assertThat(c.issuedAt()).isEqualTo(clock.instant());
		assertThat(c.expiresAt()).isEqualTo(clock.instant().plus(Duration.ofMinutes(5)));
		assertThat(c.message())
				.startsWith("localhost:5173 wants you to sign in with your Ethereum account:\n" + TestWallets.PATIENT.getAddress().substring(0, 2))
				.contains("\nChain ID: 31337\n", "\nNonce: " + c.nonce() + "\n", "\nURI: " + SITE + "\n")
				.endsWith("Expiration Time: 2026-12-05T20:35:00.000Z")
				.doesNotContain(c.challengeToken());
	}

	@Test
	void everyChallengeHasAFreshNonceAndToken() {
		IssuedChallenge a = issue(TestWallets.PATIENT);
		IssuedChallenge b = issue(TestWallets.PATIENT);
		assertThat(a.nonce()).isNotEqualTo(b.nonce());
		assertThat(a.challengeToken()).isNotEqualTo(b.challengeToken());
	}

	@Test
	void a01_validSignatureYieldsTheMappedRole() {
		VerifiedWallet wallet = signAndVerify(issue(TestWallets.CLINICIAN), TestWallets.CLINICIAN);

		assertThat(wallet.address()).isEqualTo(TestWallets.address(TestWallets.CLINICIAN));
		assertThat(wallet.role()).isEqualTo(Role.CLINICIAN);
		assertThat(wallet.chainId()).isEqualTo(31337);
	}

	@Test
	void a02_alteredSignatureIsRejected() {
		IssuedChallenge c = issue(TestWallets.PATIENT);
		String sig = TestWallets.sign(TestWallets.PATIENT, c.message());
		String altered = sig.substring(0, 20) + (sig.charAt(20) == 'a' ? 'b' : 'a') + sig.substring(21);

		assertThatThrownBy(() -> service.verify(c.nonce(), c.message(), altered, c.challengeToken(), SITE))
				.isInstanceOf(AuthenticationFailedException.class);
	}

	@Test
	void a03_challengeIsRejectedFromItsExpiryInstant() {
		IssuedChallenge late = issue(TestWallets.PATIENT);
		clock.set(late.expiresAt());
		assertThatThrownBy(() -> signAndVerify(late, TestWallets.PATIENT))
				.isInstanceOf(AuthenticationFailedException.class).hasMessageContaining("expired");

		IssuedChallenge inTime = issue(TestWallets.PATIENT);
		clock.set(inTime.expiresAt().minusMillis(1));
		assertThat(signAndVerify(inTime, TestWallets.PATIENT).role()).isEqualTo(Role.PATIENT);
	}

	@Test
	void a04_aNonceWorksOnlyOnce() {
		IssuedChallenge c = issue(TestWallets.PATIENT);
		String sig = TestWallets.sign(TestWallets.PATIENT, c.message());
		service.verify(c.nonce(), c.message(), sig, c.challengeToken(), SITE);

		assertThatThrownBy(() -> service.verify(c.nonce(), c.message(), sig, c.challengeToken(), SITE))
				.isInstanceOf(AuthenticationFailedException.class).hasMessageContaining("already used");
	}

	@Test
	void aFailedAttemptAlsoSpendsTheNonce() {
		IssuedChallenge c = issue(TestWallets.PATIENT);
		assertThatThrownBy(() -> signAndVerify(c, TestWallets.CLINICIAN)).isInstanceOf(AuthenticationFailedException.class);

		assertThatThrownBy(() -> signAndVerify(c, TestWallets.PATIENT))
				.isInstanceOf(AuthenticationFailedException.class).hasMessageContaining("already used");
		assertThat(service.pendingCount()).isZero();
	}

	@Test
	void a05_aMessageForAnotherDomainIsRejected() {
		IssuedChallenge c = issue(TestWallets.PATIENT);
		String forged = c.message().replace("localhost:5173 wants", "evil.example wants");

		assertThatThrownBy(() -> service.verify(c.nonce(), forged, TestWallets.sign(TestWallets.PATIENT, forged),
				c.challengeToken(), SITE)).isInstanceOf(AuthenticationFailedException.class);
	}

	@Test
	void a05_submittingFromAnotherAllowedSiteIsRejected() {
		IssuedChallenge c = issue(TestWallets.PATIENT);

		assertThatThrownBy(() -> service.verify(c.nonce(), c.message(), TestWallets.sign(TestWallets.PATIENT, c.message()),
				c.challengeToken(), OTHER_SITE)).isInstanceOf(AuthenticationFailedException.class)
				.hasMessageContaining("another site");
	}

	@Test
	void a06_aMessageForAnotherChainIsRejected() {
		IssuedChallenge c = issue(TestWallets.PATIENT);
		String forged = c.message().replace("Chain ID: 31337", "Chain ID: 1");

		assertThatThrownBy(() -> service.verify(c.nonce(), forged, TestWallets.sign(TestWallets.PATIENT, forged),
				c.challengeToken(), SITE)).isInstanceOf(AuthenticationFailedException.class);
	}

	@Test
	void a06_challengesAreOnlyIssuedForTheDevelopmentChain() {
		assertThatThrownBy(() -> service.issue(TestWallets.PATIENT.getAddress(), 1L, SITE))
				.isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> service.issue(TestWallets.PATIENT.getAddress(), null, SITE))
				.isInstanceOf(ValidationFailedException.class);
	}

	@Test
	void a07_anotherAccountsSignatureIsRejected() {
		assertThatThrownBy(() -> signAndVerify(issue(TestWallets.PATIENT), TestWallets.RESEARCHER))
				.isInstanceOf(AuthenticationFailedException.class).hasMessageContaining("another account");
	}

	@Test
	void a08_aChallengeCanOnlyBeRedeemedWithItsOwnChallengeToken() {
		IssuedChallenge mine = issue(TestWallets.PATIENT);
		IssuedChallenge someoneElses = issue(TestWallets.PATIENT);
		String sig = TestWallets.sign(TestWallets.PATIENT, mine.message());

		assertThatThrownBy(() -> service.verify(mine.nonce(), mine.message(), sig, someoneElses.challengeToken(), SITE))
				.isInstanceOf(AuthenticationFailedException.class).hasMessageContaining("token");
		assertThatThrownBy(() -> service.verify(someoneElses.nonce(), someoneElses.message(),
				TestWallets.sign(TestWallets.PATIENT, someoneElses.message()), null, SITE))
				.isInstanceOf(AuthenticationFailedException.class);
	}

	@Test
	void aGenuineWalletWithoutARoleGetsNoSession() {
		assertThatThrownBy(() -> signAndVerify(issue(TestWallets.ADMIN), TestWallets.ADMIN))
				.isInstanceOf(UnsupportedAccountException.class);
	}

	@Test
	void unknownOriginsAndMalformedInputAreRejected() {
		assertThatThrownBy(() -> service.issue(TestWallets.PATIENT.getAddress(), 31337L, "http://evil.example"))
				.isInstanceOf(AuthenticationFailedException.class);
		assertThatThrownBy(() -> service.issue("not-an-address", 31337L, SITE)).isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> service.verify(null, "m", "0x", "t", SITE)).isInstanceOf(AuthenticationFailedException.class);
	}

	@Test
	void requestsWithoutOriginUseTheDefaultSite() {
		IssuedChallenge c = service.issue(TestWallets.PATIENT.getAddress(), 31337L, null);
		assertThat(c.uri()).isEqualTo(SITE);
		assertThat(service.verify(c.nonce(), c.message(), TestWallets.sign(TestWallets.PATIENT, c.message()),
				c.challengeToken(), null).role()).isEqualTo(Role.PATIENT);
	}

	@Test
	void pendingChallengesAreBoundedAndExpiredOnesAreDropped() {
		service = newService(2);
		issue(TestWallets.PATIENT);
		issue(TestWallets.PATIENT);
		assertThatThrownBy(() -> issue(TestWallets.PATIENT)).isInstanceOf(ChallengeCapacityException.class);

		clock.advance(Duration.ofMinutes(5));
		assertThat(issue(TestWallets.PATIENT).nonce()).isNotBlank();
		assertThat(service.pendingCount()).isEqualTo(1);
	}

	static final class MutableClock extends Clock {

		private Instant now;

		MutableClock(Instant start) {
			this.now = start;
		}

		void set(Instant instant) {
			now = instant;
		}

		void advance(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public Instant instant() {
			return now;
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}
	}
}
