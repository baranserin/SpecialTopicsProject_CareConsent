package com.careconsent.gateway.release;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.careconsent.gateway.access.AccessRequestService;
import com.careconsent.gateway.ids.Bytes32;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * The research export of one version (FR-23, TC-RES-002): only the approved top-level FHIR elements, and
 * inside them nothing that can carry a direct identifier or free text.
 *
 * <p>The approved elements come from the request's fixed terms and are always a subset of
 * {@link AccessRequestService#RESEARCH_FIELDS}, which leaves out {@code subject}, {@code patient},
 * {@code identifier}, names and notes. Below that, any object holding a {@code reference} (a link to the
 * patient or another resource) is dropped whole, and the keys {@link #DROPPED_KEYS} are removed at every
 * depth, so a marker planted in {@code code.text} or an extension does not leave the gateway either.
 */
final class ResearchProjection {

	/** Free text, local ids and extensions: never exported, at any depth. */
	static final Set<String> DROPPED_KEYS = Set.of("id", "text", "note", "extension", "modifierExtension", "identifier",
			"reference", "contained", "meta");

	private ResearchProjection() {
	}

	/** One exported row: the source version, its resource type and the approved fields it has. */
	static Map<String, Object> project(Bytes32 versionId, JsonNode fhir, List<String> approvedFields) {
		Map<String, Object> row = new LinkedHashMap<>();
		row.put("version", versionId.toHex());
		row.put("resourceType", fhir.get("resourceType").asString());
		for (String field : approvedFields) {
			if (!AccessRequestService.RESEARCH_FIELDS.contains(field) || !fhir.has(field)) {
				continue;
			}
			JsonNode clean = clean(fhir.get(field));
			if (clean != null) {
				row.put(field, clean);
			}
		}
		return row;
	}

	private static JsonNode clean(JsonNode node) {
		if (node.isObject()) {
			if (node.has("reference")) {
				return null;
			}
			ObjectNode out = JsonNodeFactory.instance.objectNode();
			for (Map.Entry<String, JsonNode> e : node.properties()) {
				if (DROPPED_KEYS.contains(e.getKey())) {
					continue;
				}
				JsonNode value = clean(e.getValue());
				if (value != null) {
					out.set(e.getKey(), value);
				}
			}
			return out.isEmpty() ? null : out;
		}
		if (node.isArray()) {
			ArrayNode out = JsonNodeFactory.instance.arrayNode();
			for (JsonNode item : node) {
				JsonNode value = clean(item);
				if (value != null) {
					out.add(value);
				}
			}
			return out.isEmpty() ? null : out;
		}
		return node.deepCopy();
	}
}
