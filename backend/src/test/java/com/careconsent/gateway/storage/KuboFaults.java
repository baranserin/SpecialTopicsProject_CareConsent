package com.careconsent.gateway.storage;

/**
 * Lets tests outside this package switch the faults of {@link FakeKuboNode} (TC-ERR-001 F01, F02, F04).
 */
public final class KuboFaults {

	private KuboFaults() {
	}

	/** Every node answers 500: no private IPFS read succeeds (F02). */
	public static void unavailable(FakeKuboNode... nodes) {
		set(FakeKuboNode.Fault.ERROR_500, nodes);
	}

	/** {@code cat} returns the stored bytes with the last byte flipped: digest differs from the registry (F04). */
	public static void corruptReads(FakeKuboNode... nodes) {
		set(FakeKuboNode.Fault.CORRUPT_CAT, nodes);
	}

	/** Removes every stored object: the CID has no retrievable object (F01). */
	public static void forgetAll(FakeKuboNode... nodes) {
		FakeKuboNode.NETWORK.clear();
		for (FakeKuboNode node : nodes) {
			node.local.clear();
			node.pins.clear();
		}
	}

	public static void heal(FakeKuboNode... nodes) {
		set(FakeKuboNode.Fault.NONE, nodes);
	}

	private static void set(FakeKuboNode.Fault fault, FakeKuboNode... nodes) {
		for (FakeKuboNode node : nodes) {
			node.fault.set(fault);
		}
	}
}
