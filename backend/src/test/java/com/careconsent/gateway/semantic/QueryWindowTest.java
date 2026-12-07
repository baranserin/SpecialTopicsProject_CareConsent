package com.careconsent.gateway.semantic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.careconsent.gateway.api.ValidationFailedException;

/**
 * K2: the gateway's window equals the frontend's {@code evaluationWindow()}
 * ({@code frontend/src/api/clinicalQueries.ts}). The expected values were produced by running that exact
 * function body in Node.js, including the {@code Date.UTC} roll-over of 29 February.
 */
class QueryWindowTest {

	@ParameterizedTest(name = "chain time {0}")
	@CsvSource({
			"2026-12-01T09:30:00Z, 2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z",
			"2026-12-01T00:00:00Z, 2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z",
			"2026-11-30T23:59:59Z, 2025-11-30T00:00:00Z, 2026-11-30T00:00:00Z",
			"2028-02-29T12:00:00Z, 2027-03-01T00:00:00Z, 2028-02-29T00:00:00Z",
			"2024-02-29T00:00:00Z, 2023-03-01T00:00:00Z, 2024-02-29T00:00:00Z",
			"2027-01-15T08:00:00Z, 2026-01-15T00:00:00Z, 2027-01-15T00:00:00Z" })
	@DisplayName("matches the frontend evaluationWindow() for the same chain time")
	void sameAsFrontend(String chainTime, String start, String end) {
		QueryWindow w = QueryWindow.forChainTime(Instant.parse(chainTime).getEpochSecond());
		assertThat(w.start()).isEqualTo(Instant.parse(start));
		assertThat(w.end()).isEqualTo(Instant.parse(end));
	}

	@Test
	@DisplayName("an earlier windowEnd (acceptance runs) moves the whole window; the start is never taken from the client")
	void fixedAcceptanceEnd() {
		long chainNow = Instant.parse("2026-12-07T18:00:00Z").getEpochSecond();
		QueryWindow w = QueryWindow.resolve("2026-12-01T00:00:00Z", chainNow);
		assertThat(w).isEqualTo(new QueryWindow(Instant.parse("2025-12-01T00:00:00Z"), Instant.parse("2026-12-01T00:00:00Z")));
		assertThat(QueryWindow.resolve(null, chainNow).end()).isEqualTo(Instant.parse("2026-12-07T00:00:00Z"));
	}

	@Test
	@DisplayName("a windowEnd after the current chain day, inside a day or malformed is refused")
	void refusedEnds() {
		long chainNow = Instant.parse("2026-12-07T18:00:00Z").getEpochSecond();
		assertThatThrownBy(() -> QueryWindow.resolve("2026-12-08T00:00:00Z", chainNow))
				.isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> QueryWindow.resolve("2026-12-01T10:00:00Z", chainNow))
				.isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> QueryWindow.resolve("2026-12-01", chainNow)).isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> QueryWindow.resolve("2026-12-01T00:00:00+03:00", chainNow))
				.isInstanceOf(ValidationFailedException.class);
	}
}
