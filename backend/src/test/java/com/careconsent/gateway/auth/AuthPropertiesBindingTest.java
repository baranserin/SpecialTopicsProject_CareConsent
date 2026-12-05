package com.careconsent.gateway.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;

/** The YAML files bind to the intended sign-in settings (and 0x keys are not misread as numbers). */
class AuthPropertiesBindingTest {

	private static AuthProperties bind(String... files) throws IOException {
		StandardEnvironment env = new StandardEnvironment();
		YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
		for (String file : files) {
			List<PropertySource<?>> sources = loader.load(file, new ClassPathResource(file));
			sources.forEach(env.getPropertySources()::addFirst);
		}
		return Binder.get(env).bind("careconsent.auth", AuthProperties.class).get();
	}

	@Test
	void sharedDefaultsAllowNoWalletToSignIn() throws IOException {
		AuthProperties auth = bind("application.yml");
		assertThat(auth.challengeTtl()).isEqualTo(Duration.ofMinutes(5));
		assertThat(auth.sessionTtl()).isEqualTo(Duration.ofMinutes(30));
		assertThat(auth.defaultOrigin()).isEqualTo("http://localhost:5173");
		assertThat(new RoleDirectory(auth).roleOf(TestWallets.address(TestWallets.PATIENT))).isEmpty();
	}

	@Test
	void devProfileMapsTheSyntheticAnvilAccounts() throws IOException {
		RoleDirectory roles = new RoleDirectory(bind("application.yml", "application-dev.yml"));

		assertThat(roles.roleOf(TestWallets.address(TestWallets.PATIENT))).contains(Role.PATIENT);
		assertThat(roles.roleOf(TestWallets.address(TestWallets.CLINICIAN))).contains(Role.CLINICIAN);
		assertThat(roles.roleOf(TestWallets.address(TestWallets.RESEARCHER))).contains(Role.RESEARCHER);
		assertThat(roles.roleOf(TestWallets.address(TestWallets.ADMIN))).isEmpty();
	}
}
