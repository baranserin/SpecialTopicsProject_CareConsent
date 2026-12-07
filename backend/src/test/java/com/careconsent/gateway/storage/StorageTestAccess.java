package com.careconsent.gateway.storage;

/** Test-only access to package-private storage constants for tests in other packages. */
public final class StorageTestAccess {

	/** The sealed-field label under which the manifest keeps a version's CID. */
	public static final String CID_FIELD = StoragePipeline.CID_FIELD;

	private StorageTestAccess() {
	}
}
