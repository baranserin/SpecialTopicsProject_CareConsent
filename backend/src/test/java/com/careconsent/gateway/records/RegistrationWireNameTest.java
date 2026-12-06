package com.careconsent.gateway.records;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Locale;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import com.careconsent.gateway.records.RecordsService.Registration;

/** The wire names the frontend parses must not depend on the JVM's default locale. */
class RegistrationWireNameTest {

	private final Locale original = Locale.getDefault();

	@AfterEach
	void restore() {
		Locale.setDefault(original);
	}

	@Test
	void wireNamesAreTheSameUnderATurkishDefaultLocale() {
		Locale.setDefault(Locale.forLanguageTag("tr-TR"));

		assertThat(Registration.REGISTERED.wireName()).isEqualTo("registered");
		assertThat(Registration.PENDING.wireName()).isEqualTo("pending");
		assertThat(Registration.MISMATCH.wireName()).isEqualTo("mismatch");
		assertThat(Registration.INTEGRITY_FAILURE.wireName()).isEqualTo("integrity-failure");
	}
}
