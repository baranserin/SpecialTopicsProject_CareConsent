package com.careconsent.gateway.semantic;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;

import com.careconsent.gateway.api.ValidationFailedException;

/**
 * The half-open evaluation interval {@code [start, end)} of the interval templates (T1, T4, T5), decision K2.
 *
 * <p>{@code end} is the start of the UTC day of the latest confirmed block, {@code start} the same calendar
 * day one year earlier. The rule is the frontend's {@code evaluationWindow()} in
 * {@code frontend/src/api/clinicalQueries.ts} to the second, including its {@code Date.UTC} day overflow: a
 * 29 February end starts on 1 March of the previous year. The client may name an earlier {@code end} (a
 * UTC day start, used by the fixed-date acceptance runs) but never a {@code start}.
 */
public record QueryWindow(Instant start, Instant end) {

	public QueryWindow {
		if (!start.isBefore(end)) {
			throw new IllegalArgumentException("window start must be before its end");
		}
	}

	/** The window ending at the UTC day start of {@code chainTimestamp} (Unix seconds of the confirmed block). */
	public static QueryWindow forChainTime(long chainTimestamp) {
		LocalDate day = Instant.ofEpochSecond(chainTimestamp).atZone(ZoneOffset.UTC).toLocalDate();
		return endingOn(day);
	}

	/**
	 * The window for a requested {@code windowEnd}, or the chain-time window when none is given.
	 *
	 * @param requestedEnd ISO-8601 UTC instant at 00:00:00Z, or {@code null}
	 * @throws ValidationFailedException if it is malformed, not a UTC day start, or after the chain-time end
	 */
	public static QueryWindow resolve(String requestedEnd, long chainTimestamp) {
		QueryWindow current = forChainTime(chainTimestamp);
		if (requestedEnd == null) {
			return current;
		}
		Instant end = parseDayStart("windowEnd", requestedEnd);
		if (end.isAfter(current.end())) {
			throw new ValidationFailedException("windowEnd must not be later than the start of the current chain day");
		}
		return endingOn(end.atZone(ZoneOffset.UTC).toLocalDate());
	}

	/** Checks the shape of a requested {@code windowEnd} before anything else runs (TC-QRY-002 Q05). */
	public static Instant parseDayStart(String field, String value) {
		Instant at;
		try {
			at = Instant.parse(value);
		}
		catch (DateTimeParseException | NullPointerException ex) {
			throw new ValidationFailedException(field + " must be a UTC timestamp such as 2026-12-01T00:00:00Z");
		}
		if (!value.endsWith("Z") || at.getEpochSecond() % 86_400 != 0 || at.getNano() != 0) {
			throw new ValidationFailedException(field + " must be the start of a UTC day, such as 2026-12-01T00:00:00Z");
		}
		return at;
	}

	private static QueryWindow endingOn(LocalDate day) {
		// Date.UTC(year - 1, month, day): an out-of-range day rolls into the next month, as in JavaScript.
		LocalDate startDay = LocalDate.of(day.getYear() - 1, day.getMonth(), 1).plusDays(day.getDayOfMonth() - 1L);
		return new QueryWindow(startDay.atStartOfDay(ZoneOffset.UTC).toInstant(), day.atStartOfDay(ZoneOffset.UTC).toInstant());
	}
}
