package com.careconsent.gateway.logging;

import ch.qos.logback.classic.pattern.MessageConverter;
import ch.qos.logback.classic.spi.ILoggingEvent;

/**
 * Logback converter for the {@code %redactedMsg} pattern word: the formatted log message with
 * {@link Redact#scrub(String)} applied. Configured in {@code logback-spring.xml}.
 */
public class RedactingMessageConverter extends MessageConverter {

	@Override
	public String convert(ILoggingEvent event) {
		return Redact.scrub(super.convert(event));
	}
}
