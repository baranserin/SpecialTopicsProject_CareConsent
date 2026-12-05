package com.careconsent.gateway.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.ChallengeServiceTest.MutableClock;
import com.careconsent.gateway.auth.SessionStore.IssuedSession;

class SessionStoreTest {

	final MutableClock clock = new MutableClock(Instant.parse("2026-12-05T20:30:00Z"));

	final SessionStore store = new SessionStore(
			new AuthProperties(Duration.ofMinutes(5), Duration.ofMinutes(30), 10, "http://localhost:5173", Map.of()), clock);

	final VerifiedWallet patient = new VerifiedWallet(TestWallets.address(TestWallets.PATIENT), Role.PATIENT, 31337);

	@Test
	void aNewSessionLastsThirtyMinutesAndIsFoundByItsToken() {
		IssuedSession issued = store.create(patient);

		assertThat(issued.token()).matches("[A-Za-z0-9_-]{43}");
		assertThat(issued.session().signedInAt()).isEqualTo(clock.instant());
		assertThat(issued.session().expiresAt()).isEqualTo(clock.instant().plus(Duration.ofMinutes(30)));
		assertThat(store.find(issued.token())).contains(issued.session());
		assertThat(issued.toString()).doesNotContain(issued.token());
	}

	@Test
	void tokensAreUniqueAndUnknownOrMalformedTokensFindNothing() {
		IssuedSession a = store.create(patient);
		IssuedSession b = store.create(patient);
		assertThat(a.token()).isNotEqualTo(b.token());

		assertThat(store.find(null)).isEmpty();
		assertThat(store.find("")).isEmpty();
		assertThat(store.find("x".repeat(43))).isEmpty();
		assertThat(store.find(a.token() + "x")).isEmpty();
	}

	@Test
	void aSessionEndsAtItsExpiryInstant() {
		IssuedSession issued = store.create(patient);

		clock.set(issued.session().expiresAt().minusMillis(1));
		assertThat(store.find(issued.token())).isPresent();
		clock.set(issued.session().expiresAt());
		assertThat(store.find(issued.token())).isEmpty();
		assertThat(store.size()).isZero();
	}

	@Test
	void revokedSessionsAreGone() {
		IssuedSession issued = store.create(patient);
		store.revoke(issued.token());
		assertThat(store.find(issued.token())).isEmpty();
	}

	@Test
	void expiredSessionsArePurgedWhenNewOnesAreCreated() {
		store.create(patient);
		store.create(patient);
		clock.advance(Duration.ofMinutes(31));
		store.create(patient);
		assertThat(store.size()).isEqualTo(1);
	}
}
