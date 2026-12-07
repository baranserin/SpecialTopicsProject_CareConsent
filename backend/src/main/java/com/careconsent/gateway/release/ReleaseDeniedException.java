package com.careconsent.gateway.release;

import com.careconsent.gateway.access.DenyReason;

/**
 * A release the gateway refuses: a consent check failed, or a research export or settlement is not
 * eligible. Reported as 403 {@code DENIED} with a fixed text; the reason is logged only, so a caller cannot
 * learn which part of someone else's grant it got wrong.
 */
public class ReleaseDeniedException extends RuntimeException {

	private static final long serialVersionUID = 1L;

	private final String reason;

	public ReleaseDeniedException(String reason) {
		super("release denied: " + reason);
		this.reason = reason;
	}

	public ReleaseDeniedException(DenyReason reason) {
		this(reason.name());
	}

	public String reason() {
		return reason;
	}
}
