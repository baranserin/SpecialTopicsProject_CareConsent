package com.careconsent.gateway.chain;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * An in-process JSON-RPC endpoint standing in for an EVM node, so the adapter's failure handling can
 * be tested without Anvil. Each method is answered by a handler that returns either a result value or
 * an error object; unknown methods get a JSON-RPC "method not found" error.
 */
final class FakeEvmNode implements AutoCloseable {

	static final JsonMapper JSON = JsonMapper.builder().build();

	/** What a handler answers: exactly one of {@code result} and {@code error} is set. */
	record Answer(Object result, Map<String, Object> error) {

		static Answer result(Object value) {
			return new Answer(value, null);
		}

		static Answer error(int code, String message, String data) {
			return new Answer(null, data == null ? Map.of("code", code, "message", message)
					: Map.of("code", code, "message", message, "data", data));
		}
	}

	private final HttpServer server;

	final Map<String, Function<JsonNode, Answer>> handlers = new ConcurrentHashMap<>();

	/** Every request received, as parsed JSON. */
	final List<JsonNode> requests = new CopyOnWriteArrayList<>();

	FakeEvmNode() throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/", this::handle);
		server.start();
		handlers.put("eth_chainId", params -> Answer.result("0x7a69"));
		handlers.put("eth_getBlockByNumber", params -> Answer.result(Map.of("number", "0x2a", "timestamp", "0x6955b900",
				"hash", "0x" + "ab".repeat(32), "transactions", List.of())));
	}

	String url() {
		return "http://127.0.0.1:" + server.getAddress().getPort();
	}

	List<JsonNode> requests(String method) {
		return requests.stream().filter(r -> method.equals(r.path("method").asString())).toList();
	}

	private void handle(HttpExchange exchange) throws IOException {
		JsonNode request = JSON.readTree(exchange.getRequestBody().readAllBytes());
		requests.add(request);
		String method = request.path("method").asString();
		Function<JsonNode, Answer> handler = handlers.get(method);
		Answer answer = handler == null ? Answer.error(-32601, "method not found", null) : handler.apply(request.path("params"));

		ObjectNode response = JSON.createObjectNode();
		response.put("jsonrpc", "2.0");
		response.set("id", request.path("id"));
		if (answer.error() != null) {
			response.set("error", JSON.valueToTree(answer.error()));
		}
		else {
			response.set("result", JSON.valueToTree(answer.result()));
		}
		byte[] body = JSON.writeValueAsBytes(response);
		exchange.getResponseHeaders().add("Content-Type", "application/json");
		exchange.sendResponseHeaders(200, body.length);
		try (OutputStream out = exchange.getResponseBody()) {
			out.write(body);
		}
	}

	@Override
	public void close() {
		server.stop(0);
	}

	static String utf8(byte[] bytes) {
		return new String(bytes, StandardCharsets.UTF_8);
	}
}
