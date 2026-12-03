package com.careconsent.gateway.logging;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/**
 * Checks that the logging configuration actually applied at runtime (logback-spring.xml)
 * redacts CIDs and private-key-sized hex values that reach a log call.
 */
@SpringBootTest
@ExtendWith(OutputCaptureExtension.class)
class LogRedactionIntegrationTest {

	private static final Logger log = LoggerFactory.getLogger(LogRedactionIntegrationTest.class);

	@Test
	void plantedSecretsNeverReachTheConsole(CapturedOutput output) {
		String plantedCid = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
		String plantedKey = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";

		log.info("storing object {} signed with {}", plantedCid, plantedKey);

		assertThat(output.getOut())
				.contains("storing object <cid> signed with 0x59c6995e…")
				.doesNotContain(plantedCid)
				.doesNotContain(plantedKey);
	}
}
