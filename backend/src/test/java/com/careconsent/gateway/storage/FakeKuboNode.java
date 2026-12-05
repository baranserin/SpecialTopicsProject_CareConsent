package com.careconsent.gateway.storage;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicReference;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * An in-process stand-in for one Kubo node's RPC API, built on the JDK's HTTP server so the tests
 * need no extra dependency. It speaks just enough of {@code add}, {@code cat}, {@code pin/add},
 * {@code pin/ls} and {@code pin/rm}, and can be told to fail in specific ways.
 */
public final class FakeKuboNode implements AutoCloseable {

	enum Fault {
		NONE, ERROR_500, SLOW, GARBAGE_JSON, WRONG_PIN, BAD_CID,
		/** {@code cat} answers with the stored bytes, last byte flipped (bit rot or a malicious node). */
		CORRUPT_CAT
	}

	/** Objects shared by all fake nodes, standing in for content reachable over the private network. */
	static final Map<String, byte[]> NETWORK = new ConcurrentHashMap<>();

	private final HttpServer server;

	final Map<String, byte[]> local = new ConcurrentHashMap<>();

	final Set<String> pins = ConcurrentHashMap.newKeySet();

	final List<String> calls = new CopyOnWriteArrayList<>();

	final AtomicReference<Fault> fault = new AtomicReference<>(Fault.NONE);

	volatile String lastContentType;

	volatile byte[] lastBody;

	public FakeKuboNode() throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/api/v0/", this::handle);
		server.start();
	}

	public String apiUrl() {
		return "http://127.0.0.1:" + server.getAddress().getPort();
	}

	static String cidFor(byte[] data) {
		try {
			byte[] digest = MessageDigest.getInstance("SHA-256").digest(data);
			return "bafkrei" + base32(digest).substring(0, 52);
		}
		catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
	}

	private static String base32(byte[] bytes) {
		String alphabet = "abcdefghijklmnopqrstuvwxyz234567";
		StringBuilder out = new StringBuilder();
		int buffer = 0;
		int bits = 0;
		for (byte b : bytes) {
			buffer = (buffer << 8) | (b & 0xff);
			bits += 8;
			while (bits >= 5) {
				out.append(alphabet.charAt((buffer >> (bits - 5)) & 31));
				bits -= 5;
			}
		}
		if (bits > 0) {
			out.append(alphabet.charAt((buffer << (5 - bits)) & 31));
		}
		return out.toString();
	}

	private void handle(HttpExchange ex) throws IOException {
		String op = ex.getRequestURI().getPath().substring("/api/v0/".length());
		Map<String, String> query = query(ex.getRequestURI().getRawQuery());
		calls.add(ex.getRequestMethod() + " " + op + " " + new java.util.TreeMap<>(query));
		lastContentType = ex.getRequestHeaders().getFirst("Content-Type");
		lastBody = ex.getRequestBody().readAllBytes();

		if (!"POST".equals(ex.getRequestMethod())) {
			reply(ex, 405, "text/plain", "405 - Method Not Allowed".getBytes(StandardCharsets.UTF_8));
			return;
		}
		switch (fault.get()) {
			case ERROR_500 -> {
				error(ex, "internal failure for " + query.getOrDefault("arg", "?"));
				return;
			}
			case SLOW -> {
				try {
					Thread.sleep(3_000);
				}
				catch (InterruptedException ignored) {
					Thread.currentThread().interrupt();
				}
			}
			case GARBAGE_JSON -> {
				reply(ex, 200, "application/json", "{not json".getBytes(StandardCharsets.UTF_8));
				return;
			}
			default -> {
			}
		}
		switch (op) {
			case "add" -> {
				byte[] data = filePart(lastBody, lastContentType);
				String cid = fault.get() == Fault.BAD_CID ? "not-a-cid" : cidFor(data);
				local.put(cid, data);
				NETWORK.put(cid, data);
				if ("true".equals(query.get("pin"))) {
					pins.add(cid);
				}
				json(ex, "{\"Name\":\"envelope\",\"Hash\":\"" + cid + "\",\"Size\":\"" + data.length + "\"}\n");
			}
			case "cat" -> {
				String cid = query.get("arg");
				byte[] data = local.getOrDefault(cid, NETWORK.get(cid));
				if (data == null) {
					error(ex, "block was not found locally (offline): " + cid);
				}
				else {
					if (fault.get() == Fault.CORRUPT_CAT) {
						data = data.clone();
						data[data.length - 1] ^= 0x01;
					}
					reply(ex, 200, "text/plain", data);
				}
			}
			case "pin/add" -> {
				String cid = query.get("arg");
				byte[] data = local.getOrDefault(cid, NETWORK.get(cid));
				if (data == null) {
					error(ex, "could not fetch " + cid);
					return;
				}
				local.put(cid, data);
				pins.add(cid);
				String reported = fault.get() == Fault.WRONG_PIN ? cidFor(new byte[] { 1 }) : cid;
				json(ex, "{\"Pins\":[\"" + reported + "\"]}");
			}
			case "pin/ls" -> {
				String cid = query.get("arg");
				if (pins.contains(cid)) {
					json(ex, "{\"Keys\":{\"" + cid + "\":{\"Type\":\"recursive\",\"Name\":\"\"}}}");
				}
				else {
					error(ex, "path '" + cid + "' is not pinned");
				}
			}
			case "pin/rm" -> {
				pins.remove(query.get("arg"));
				json(ex, "{\"Pins\":[\"" + query.get("arg") + "\"]}");
			}
			default -> error(ex, "unknown command");
		}
	}

	private static byte[] filePart(byte[] body, String contentType) {
		String boundary = contentType.substring(contentType.indexOf("boundary=") + "boundary=".length());
		byte[] headerEnd = "\r\n\r\n".getBytes(StandardCharsets.US_ASCII);
		byte[] closing = ("\r\n--" + boundary + "--").getBytes(StandardCharsets.US_ASCII);
		int start = indexOf(body, headerEnd, 0) + headerEnd.length;
		int end = indexOf(body, closing, start);
		return Arrays.copyOfRange(body, start, end);
	}

	private static int indexOf(byte[] data, byte[] pattern, int from) {
		outer: for (int i = from; i <= data.length - pattern.length; i++) {
			for (int j = 0; j < pattern.length; j++) {
				if (data[i + j] != pattern[j]) {
					continue outer;
				}
			}
			return i;
		}
		throw new IllegalArgumentException("malformed multipart body");
	}

	private static Map<String, String> query(String raw) {
		if (raw == null || raw.isEmpty()) {
			return Collections.emptyMap();
		}
		Map<String, String> result = new LinkedHashMap<>();
		for (String pair : raw.split("&")) {
			int eq = pair.indexOf('=');
			result.put(URLDecoder.decode(eq < 0 ? pair : pair.substring(0, eq), StandardCharsets.UTF_8),
					eq < 0 ? "" : URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8));
		}
		return result;
	}

	private static void json(HttpExchange ex, String body) throws IOException {
		reply(ex, 200, "application/json", body.getBytes(StandardCharsets.UTF_8));
	}

	private static void error(HttpExchange ex, String message) throws IOException {
		reply(ex, 500, "application/json",
				("{\"Message\":\"" + message + "\",\"Code\":0,\"Type\":\"error\"}").getBytes(StandardCharsets.UTF_8));
	}

	private static void reply(HttpExchange ex, int status, String type, byte[] body) throws IOException {
		ex.getResponseHeaders().set("Content-Type", type);
		ex.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
		try (OutputStream out = ex.getResponseBody()) {
			out.write(body);
		}
	}

	List<String> operations() {
		List<String> ops = new ArrayList<>();
		for (String call : calls) {
			ops.add(call.split(" ")[1]);
		}
		return ops;
	}

	@Override
	public void close() {
		server.stop(0);
	}
}
