package com.careconsent.gateway.chain;

/**
 * A contract refused a call or a gateway transaction: it reverted with one of the custom errors of
 * {@code contracts/abi} (for example {@code GrantIsRevoked} or {@code ReleaseAlreadyRecorded}).
 *
 * <p>Only the error <em>name</em> is kept. Its arguments (grant ids, addresses) are not copied into the
 * exception, so the message is safe to log.
 */
public class ChainRevertException extends RuntimeException {

	private final String operation;

	private final String errorName;

	public ChainRevertException(String operation, String errorName) {
		super(operation + " reverted with " + errorName);
		this.operation = operation;
		this.errorName = errorName;
	}

	/** The contract function that reverted, as {@code Contract.function}. */
	public String operation() {
		return operation;
	}

	/** The custom error name from the ABI, {@code Error} / {@code Panic} for the built-in ones, or {@code unknown}. */
	public String errorName() {
		return errorName;
	}
}
