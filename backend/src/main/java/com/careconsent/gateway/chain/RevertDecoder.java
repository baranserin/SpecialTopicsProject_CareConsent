package com.careconsent.gateway.chain;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns the revert data of a failed call into the name of the custom error that caused it, using the
 * error definitions of all three contract ABIs. Only the 4-byte selector is read; the arguments are
 * ignored on purpose (see {@link ChainRevertException}).
 */
final class RevertDecoder {

	/** Built-in {@code Error(string)} from {@code require(cond, "msg")} / {@code revert("msg")}. */
	static final String ERROR_STRING = "0x08c379a0";

	/** Built-in {@code Panic(uint256)} from failed asserts, overflows and similar. */
	static final String PANIC = "0x4e487b71";

	static final String UNKNOWN = "unknown";

	/** Some nodes only put the data into the message: "execution reverted: custom error 0x1234abcd…". */
	private static final Pattern DATA_IN_MESSAGE = Pattern.compile("0x[0-9a-fA-F]{8,}");

	private final Map<String, String> namesBySelector = new HashMap<>();

	RevertDecoder(ContractAbi... abis) {
		namesBySelector.put(ERROR_STRING, "Error");
		namesBySelector.put(PANIC, "Panic");
		for (ContractAbi abi : abis) {
			for (ContractAbi.AbiError error : abi.errors()) {
				String previous = namesBySelector.putIfAbsent(error.selector(), error.name());
				if (previous != null && !previous.equals(error.name())) {
					throw new IllegalStateException("error selector clash between " + previous + " and " + error.name());
				}
			}
		}
	}

	/**
	 * @param data revert data ({@code 0x} + selector + arguments), may be null
	 * @param message the node's error message, used only when {@code data} is missing
	 * @return the error name, or {@value #UNKNOWN}
	 */
	String errorName(String data, String message) {
		String selector = selectorOf(data);
		if (selector == null && message != null) {
			Matcher m = DATA_IN_MESSAGE.matcher(message);
			if (m.find()) {
				selector = selectorOf(m.group());
			}
		}
		return selector == null ? UNKNOWN : namesBySelector.getOrDefault(selector, UNKNOWN);
	}

	private static String selectorOf(String data) {
		if (data == null) {
			return null;
		}
		String hex = data.trim();
		if (hex.startsWith("\"") && hex.endsWith("\"") && hex.length() >= 2) {
			hex = hex.substring(1, hex.length() - 1);
		}
		if (!hex.startsWith("0x") || hex.length() < 10) {
			return null;
		}
		return hex.substring(0, 10).toLowerCase(Locale.ROOT);
	}
}
