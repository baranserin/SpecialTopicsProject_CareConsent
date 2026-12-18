package com.careconsent.gateway.semantic;

import java.util.function.Consumer;

import org.apache.jena.query.Dataset;

/** Test-only bridge to {@link QueryService}'s package-private {@code afterLoad} seam for TC-QRY-003. */
public final class QueryServiceTestAccess {

	private QueryServiceTestAccess() {
	}

	public static void setAfterLoad(QueryService queries, Consumer<Dataset> seam) {
		queries.setAfterLoad(seam);
	}
}
