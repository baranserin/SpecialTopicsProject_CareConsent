package com.careconsent.gateway.storage;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;

import com.careconsent.gateway.crypto.IntegrityException;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Minimal client for one Kubo node's HTTP RPC API ({@code /api/v0/...}; every call is a POST).
 *
 * <p>Only the four calls the gateway needs: {@code add}, {@code cat}, {@code pin/add} and
 * {@code pin/ls} (plus a best-effort {@code pin/rm} for rollback). Every failure to reach the node,
 * every timeout and every unexpected answer becomes {@link StorageUnavailableException}; the node's
 * own error text is never propagated because it can contain the CID.
 */
public class IpfsClient {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private final String name;

	private final URI apiBase;

	private final HttpClient http;

	private final Duration requestTimeout;

	public IpfsClient(String name, String apiUrl, Duration connectTimeout, Duration requestTimeout) {
		if (apiUrl == null || apiUrl.isBlank()) {
			throw new IllegalArgumentException("IPFS API URL for " + name + " is not configured");
		}
		this.name = name;
		this.apiBase = URI.create(apiUrl.endsWith("/") ? apiUrl : apiUrl + "/").resolve("api/v0/");
		this.requestTimeout = requestTimeout != null ? requestTimeout : Duration.ofSeconds(30);
		this.http = HttpClient.newBuilder()
				.connectTimeout(connectTimeout != null ? connectTimeout : Duration.ofSeconds(2))
				.followRedirects(HttpClient.Redirect.NEVER)
				.build();
	}

	public String name() {
		return name;
	}

	/** Adds and pins {@code data} as a single raw object (CIDv1) and returns its CID. */
	public Cid add(byte[] data) {
		String boundary = "----careconsent-" + UUID.randomUUID();
		byte[] body = multipart(boundary, data);
		HttpRequest request = post("add?pin=true&cid-version=1&raw-leaves=true&quieter=true",
				HttpRequest.BodyPublishers.ofByteArray(body))
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.build();
		JsonNode answer = sendJson(request, "add");
		try {
			return Cid.of(answer.path("Hash").asString());
		}
		catch (IllegalArgumentException ex) {
			throw new StorageUnavailableException("IPFS " + name + " returned an unexpected add response");
		}
	}

	/**
	 * Reads the object at {@code cid}, refusing anything larger than {@code maxBytes}.
	 *
	 * @throws IntegrityException if the stored object is larger than any envelope can be
	 */
	public byte[] cat(Cid cid, int maxBytes) {
		HttpRequest request = post("cat?arg=" + encode(cid.value()), HttpRequest.BodyPublishers.noBody()).build();
		HttpResponse<InputStream> response = send(request, HttpResponse.BodyHandlers.ofInputStream(), "cat");
		try (InputStream in = response.body()) {
			if (response.statusCode() != 200) {
				throw new StorageUnavailableException("IPFS " + name + " could not return the object");
			}
			ByteArrayOutputStream out = new ByteArrayOutputStream();
			byte[] buffer = new byte[64 * 1024];
			int total = 0;
			for (int read; (read = in.read(buffer)) != -1;) {
				total += read;
				if (total > maxBytes) {
					throw new IntegrityException("stored object exceeds the maximum envelope size");
				}
				out.write(buffer, 0, read);
			}
			return out.toByteArray();
		}
		catch (IOException ex) {
			throw new StorageUnavailableException("IPFS " + name + " connection failed during cat", ex);
		}
	}

	/** Pins {@code cid} on this node, fetching it from the private network if needed. */
	public void pin(Cid cid) {
		HttpRequest request = post("pin/add?arg=" + encode(cid.value()), HttpRequest.BodyPublishers.noBody()).build();
		JsonNode answer = sendJson(request, "pin/add");
		for (JsonNode pinned : answer.path("Pins")) {
			if (cid.value().equals(pinned.asString())) {
				return;
			}
		}
		throw new StorageUnavailableException("IPFS " + name + " did not confirm the pin");
	}

	/** True iff {@code cid} is pinned recursively on this node. */
	public boolean isPinned(Cid cid) {
		HttpRequest request = post("pin/ls?type=recursive&arg=" + encode(cid.value()),
				HttpRequest.BodyPublishers.noBody()).build();
		HttpResponse<String> response = send(request, HttpResponse.BodyHandlers.ofString(), "pin/ls");
		JsonNode answer = parse(response.body(), "pin/ls");
		if (response.statusCode() == 200) {
			return answer.path("Keys").has(cid.value());
		}
		// Kubo answers "not pinned" with an error status; any other error means the node is unhealthy.
		if (answer.path("Message").asString("").contains("is not pinned")) {
			return false;
		}
		throw new StorageUnavailableException("IPFS " + name + " failed pin/ls");
	}

	/** Best-effort removal of a pin, used to roll back a half-completed store. Never throws. */
	public void unpinQuietly(Cid cid) {
		try {
			send(post("pin/rm?arg=" + encode(cid.value()), HttpRequest.BodyPublishers.noBody()).build(),
					HttpResponse.BodyHandlers.discarding(), "pin/rm");
		}
		catch (RuntimeException ignored) {
			// The object is ciphertext without a manifest entry; leaving it pinned leaks nothing.
		}
	}

	private HttpRequest.Builder post(String pathAndQuery, HttpRequest.BodyPublisher body) {
		return HttpRequest.newBuilder(apiBase.resolve(pathAndQuery)).timeout(requestTimeout).POST(body);
	}

	private JsonNode sendJson(HttpRequest request, String operation) {
		HttpResponse<String> response = send(request, HttpResponse.BodyHandlers.ofString(), operation);
		if (response.statusCode() != 200) {
			throw new StorageUnavailableException("IPFS " + name + " failed " + operation);
		}
		return parse(response.body(), operation);
	}

	private JsonNode parse(String body, String operation) {
		try {
			// quieter=true still streams one JSON object per line; the last line carries the result.
			String text = body == null ? "" : body.strip();
			int lastLine = text.lastIndexOf('\n');
			return JSON.readTree(lastLine >= 0 ? text.substring(lastLine + 1) : text);
		}
		catch (JacksonException ex) {
			throw new StorageUnavailableException("IPFS " + name + " returned an unreadable " + operation + " response");
		}
	}

	private <T> HttpResponse<T> send(HttpRequest request, HttpResponse.BodyHandler<T> handler, String operation) {
		try {
			return http.send(request, handler);
		}
		catch (HttpTimeoutException ex) {
			throw new StorageUnavailableException("IPFS " + name + " timed out during " + operation, ex);
		}
		catch (IOException ex) {
			throw new StorageUnavailableException("IPFS " + name + " is unreachable", ex);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new StorageUnavailableException("interrupted while calling IPFS " + name, ex);
		}
	}

	private static byte[] multipart(String boundary, byte[] data) {
		ByteArrayOutputStream out = new ByteArrayOutputStream(data.length + 256);
		byte[] head = ("--" + boundary + "\r\n"
				+ "Content-Disposition: form-data; name=\"file\"; filename=\"envelope\"\r\n"
				+ "Content-Type: application/octet-stream\r\n\r\n").getBytes(StandardCharsets.US_ASCII);
		byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII);
		out.writeBytes(head);
		out.writeBytes(data);
		out.writeBytes(tail);
		return out.toByteArray();
	}

	private static String encode(String value) {
		return URLEncoder.encode(value, StandardCharsets.UTF_8);
	}

	@Override
	public String toString() {
		return "IpfsClient[" + name + "]";
	}
}
