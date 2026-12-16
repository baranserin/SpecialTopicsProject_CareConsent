package com.careconsent.gateway.semantic;

import java.util.List;

import com.careconsent.gateway.ids.Bytes32;

/**
 * Raised when a multi-resource bundle import is interrupted by a storage, key-service, or database
 * failure during the per-resource storage loop (IR-04). Carries only counts and opaque version IDs
 * of the versions already stored — never clinical data, CIDs, keys, or the internal import key.
 */
public class ImportInterruptedException extends RuntimeException {

	private final int storedCount;

	private final int totalCount;

	private final List<Bytes32> storedVersionIds;

	public ImportInterruptedException(int storedCount, int totalCount, List<Bytes32> storedVersionIds, Throwable cause) {
		super(messageFor(storedCount, totalCount), cause);
		this.storedCount = storedCount;
		this.totalCount = totalCount;
		this.storedVersionIds = List.copyOf(storedVersionIds);
	}

	public int storedCount() {
		return storedCount;
	}

	public int totalCount() {
		return totalCount;
	}

	public List<Bytes32> storedVersionIds() {
		return storedVersionIds;
	}

	private static String messageFor(int storedCount, int totalCount) {
		if (storedCount <= 0) {
			return "a required service is unavailable; nothing was stored";
		}
		return "import was interrupted after storing " + storedCount + " of " + totalCount
				+ " record(s); retrying the same bundle is safe and will complete the remaining records without creating duplicates";
	}
}
