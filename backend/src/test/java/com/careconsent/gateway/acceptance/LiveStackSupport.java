package com.careconsent.gateway.acceptance;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Tag;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.web3j.crypto.Credentials;

import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.IThrowableProxy;
import ch.qos.logback.core.AppenderBase;
import org.web3j.crypto.Keys;
import org.web3j.utils.Numeric;

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.auth.SessionStore;
import com.careconsent.gateway.chain.AnvilTestChain;
import com.careconsent.gateway.chain.ChainClient;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.manifest.StorageManifestRepository;
import com.careconsent.gateway.storage.Cid;
import com.careconsent.gateway.storage.EncryptedObjectStore;
import com.careconsent.gateway.storage.IpfsClient;
import com.careconsent.gateway.storage.StoragePipeline;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * The acceptance runs (O2, TC-SEC-001, TC-PERF-001) against the real stack: the gateway on a real HTTP port,
 * the two private Kubo nodes of {@code scripts/ipfs/private-ipfs.*}, local Anvil with the contracts of
 * {@code scripts/chain/deploy-local.*}, the real key service and the real chain adapter. Nothing is faked.
 *
 * <p>The cipher, key service, object store and chain adapter are Mockito <em>spies</em> on the real beans:
 * they call the real code and only let a test observe calls (digest before unwrap before decrypt) and inject
 * the controlled faults that TC-STO-002 prescribes.
 *
 * <p>Off by default. Start the stack, then run {@code ./mvnw test -Dgroups=acceptance -DexcludedGroups=}.
 * Patient wallets are generated per run and never written anywhere; the clinician and researcher are
 * Anvil's public development accounts #3, #4 and #7.
 */
@Tag("acceptance")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class LiveStackSupport {

	static final Path REPO = Path.of("..").toAbsolutePath().normalize();

	static final Path OUT = Path.of("target", "acceptance");

	static final JsonMapper JSON = JsonMapper.builder().build();

	static final HexFormat HEX = HexFormat.of();

	/** A wallet the test plays. The private key stays in memory and is only used to sign test transactions. */
	record Wallet(Credentials credentials, EvmAddress address) {

		static Wallet of(String privateKey) {
			Credentials c = Credentials.create(privateKey);
			return new Wallet(c, EvmAddress.of(Keys.toChecksumAddress(c.getAddress())));
		}

		static Wallet random() {
			try {
				Credentials c = Credentials.create(Keys.createEcKeyPair());
				return new Wallet(c, EvmAddress.of(Keys.toChecksumAddress(c.getAddress())));
			}
			catch (Exception ex) {
				throw new IllegalStateException(ex);
			}
		}

		String key() {
			return Numeric.toHexStringWithPrefixZeroPadded(credentials.getEcKeyPair().getPrivateKey(), 64);
		}

		@Override
		public String toString() {
			return address.value(); // never the key
		}
	}

	static final Wallet CLINICIAN = Wallet.of(AnvilTestChain.CLINICIAN_KEY); // Anvil #3

	static final Wallet RESEARCHER = Wallet.of(AnvilTestChain.RESEARCHER_KEY); // Anvil #4

	/** Anvil #7, the alternate clinician of the O3 role set (public development key). */
	static final Wallet OTHER_CLINICIAN = Wallet.of("0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356");

	/** Anvil #0 deployed the contracts and is the admin that may mint test credits. */
	static final Wallet DEPLOYER = Wallet.of("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");

	/** One fresh wallet per acceptance patient ACC001–ACC050 (O2). */
	static final List<Wallet> ACC_PATIENTS = IntStream.range(0, 50).mapToObj(i -> Wallet.random()).toList();

	/** The P01 owner of the performance run, and the two marked patients of the privacy run. */
	static final Wallet PERF_P01 = Wallet.random();

	static final Wallet SEC_P01 = Wallet.random();

	static final Wallet SEC_P02 = Wallet.random();

	static final List<Wallet> PATIENTS;

	static {
		List<Wallet> all = new ArrayList<>(ACC_PATIENTS);
		all.addAll(List.of(PERF_P01, SEC_P01, SEC_P02));
		PATIENTS = Collections.unmodifiableList(all);
	}

	/** The run's key-encryption key file (temporary, outside the repository). */
	static Path kekFile;

	@DynamicPropertySource
	static void stack(DynamicPropertyRegistry registry) throws IOException {
		Path kekDir = Files.createTempDirectory("cc-acceptance");
		kekFile = kekDir.resolve("acceptance.kek");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:acceptance;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", () -> kekDir.resolve("acceptance.kek").toString());
		registry.add("careconsent.keys.generate-if-missing", () -> "true");
		registry.add("careconsent.chain.poll-interval", () -> "50ms");
		for (Wallet w : PATIENTS) {
			registry.add("careconsent.auth.roles[" + w.address().value() + "]", () -> "patient");
		}
		registry.add("careconsent.auth.roles[" + CLINICIAN.address().value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + OTHER_CLINICIAN.address().value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + RESEARCHER.address().value() + "]", () -> "researcher");
	}

	@LocalServerPort
	int port;

	@Autowired
	SessionStore sessions;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	StorageManifestRepository manifest;

	@Autowired
	StoragePipeline storage;

	@MockitoSpyBean
	AesGcmCipher cipher;

	@MockitoSpyBean
	KeyService keys;

	@MockitoSpyBean
	EncryptedObjectStore objects;

	@MockitoSpyBean
	ChainClient chainClient;

	final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

	static final IpfsClient KUBO_A = new IpfsClient("node-a", env("CC_IPFS_NODE_A_API", "http://127.0.0.1:5001"),
			Duration.ofSeconds(2), Duration.ofSeconds(30));

	static final IpfsClient KUBO_B = new IpfsClient("node-b", env("CC_IPFS_NODE_B_API", "http://127.0.0.1:5002"),
			Duration.ofSeconds(2), Duration.ofSeconds(30));

	static String env(String name, String fallback) {
		String value = System.getenv(name);
		return value == null || value.isBlank() ? fallback : value;
	}

	// --- HTTP ---------------------------------------------------------------------------------------

	/** One complete HTTP exchange, timed with a monotonic clock from submission to the complete body. */
	record Exchange(String method, String path, String caller, int status, String body, long nanos) {

		JsonNode json() {
			return JSON.readTree(body);
		}

		/** The API's {@code code} field, or "" when the body is not a JSON object. */
		String code() {
			try {
				return body == null || body.isBlank() ? "" : JSON.readTree(body).path("code").asString("");
			}
			catch (RuntimeException ex) {
				return "";
			}
		}

		double millis() {
			return nanos / 1_000_000.0;
		}
	}

	/** Every exchange of the current test class, for the TC-SEC-001 response scan. */
	final List<Exchange> exchanges = Collections.synchronizedList(new ArrayList<>());

	String token(Wallet wallet, Role role) {
		return "Bearer " + sessions.create(new VerifiedWallet(wallet.address(), role, 31337)).token();
	}

	Exchange call(String method, String path, Wallet wallet, Role role, String json) {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
				.timeout(Duration.ofSeconds(60));
		if (wallet != null) {
			request.header("Authorization", token(wallet, role));
		}
		if (json != null) {
			request.header("Content-Type", "application/json");
		}
		request.method(method, json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
		HttpRequest built = request.build();
		try {
			long start = System.nanoTime();
			HttpResponse<String> response = http.send(built, HttpResponse.BodyHandlers.ofString());
			long nanos = System.nanoTime() - start;
			Exchange exchange = new Exchange(method, path, role == null ? "anonymous" : role.name(), response.statusCode(),
					response.body(), nanos);
			exchanges.add(exchange);
			return exchange;
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new IllegalStateException(ex);
		}
	}

	// --- fixtures, import and chain ----------------------------------------------------------------

	static JsonNode readJson(Path file) {
		try {
			return JSON.readTree(Files.readString(file));
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static String sha256File(Path file) {
		try {
			return HEX.formatHex(Digests.sha256(Files.readAllBytes(file)).toBytes());
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	/** One imported and registered version, with the FHIR resource that was accepted. */
	record Imported(String patientId, String resourceType, String resourceId, Bytes32 versionId, Bytes32 digest,
			Wallet owner, JsonNode resource) {

		String label() {
			return patientId + "/" + resourceId;
		}
	}

	/** Imports {@code bundle} over HTTP as {@code owner}; the owner's wallet then registers every version on chain. */
	List<Imported> importAndRegister(AnvilTestChain chain, Wallet owner, JsonNode bundle) {
		Exchange ex = call("POST", "/api/records/import", owner, Role.PATIENT, JSON.writeValueAsString(bundle));
		assertThat(ex.status()).as("import as %s: %s", owner, ex.body()).isEqualTo(200);
		Map<String, JsonNode> byRef = new LinkedHashMap<>();
		String patientId = null;
		for (JsonNode entry : bundle.get("entry")) {
			JsonNode r = entry.get("resource");
			if ("Patient".equals(r.get("resourceType").asString())) {
				patientId = r.get("id").asString();
			}
			byRef.put(r.get("resourceType").asString() + "/" + r.get("id").asString(), r);
		}
		List<Imported> out = new ArrayList<>();
		for (JsonNode v : ex.json()) {
			Bytes32 id = Bytes32.fromHex(v.get("versionId").asString());
			Bytes32 digest = Bytes32.fromHex(v.get("ciphertextDigest").asString());
			String ref = v.get("sourceResource").asString();
			chain.registerVersion(owner.key(), id, digest, Bytes32.ZERO);
			out.add(new Imported(patientId, v.get("resourceType").asString(), ref.substring(ref.indexOf('/') + 1), id,
					digest, owner, byRef.get(ref)));
		}
		return out;
	}

	static String jsonIds(List<Bytes32> ids) {
		return ids.stream().map(id -> "\"" + id.toHex() + "\"").collect(Collectors.joining(",", "[", "]"));
	}

	/** Plays the patient's wallet: registers the scope at the gateway, then signs grantAccess on chain. */
	Bytes32 grant(AnvilTestChain chain, Wallet patient, Wallet grantee, Purpose purpose, List<Bytes32> scope) {
		Exchange ex = call("POST", "/api/scopes", patient, Role.PATIENT, "{\"versionIds\":" + jsonIds(scope) + "}");
		assertThat(ex.status()).as(ex.body()).isEqualTo(200);
		Bytes32 commitment = Bytes32.fromHex(ex.json().get("scopeCommitment").asString());
		Bytes32 grantId = AnvilTestChain.randomId();
		chain.grantAccess(patient.key(), grantId, grantee.address(), purpose, commitment,
				chain.client.now().timestamp() + 86_400);
		return grantId;
	}

	Exchange query(String template, Wallet clinician, Bytes32 grantId, Wallet patient, String windowEnd) {
		String body = "{\"grantId\":\"" + grantId.toHex() + "\",\"patient\":\"" + patient.address().value() + "\""
				+ (windowEnd == null ? "" : ",\"windowEnd\":\"" + windowEnd + "\"") + "}";
		return call("POST", "/api/queries/" + template, clinician, Role.CLINICIAN, body);
	}

	/** The manifest CID of a version. Test-only privileged read: the CID is never printed or written. */
	Cid cidOf(Bytes32 versionId) {
		byte[] sealed = manifest.findByVersionId(versionId).orElseThrow().cidEncrypted();
		return Cid.of(new String(keys.openField(com.careconsent.gateway.storage.StorageTestAccess.CID_FIELD, versionId, sealed), StandardCharsets.US_ASCII));
	}

	long receiptRows() {
		return jdbc.sql("SELECT COUNT(*) FROM release_receipt").query(Long.class).single();
	}

	static long count(List<String> haystacks, String needle) {
		return haystacks.stream().filter(h -> h.contains(needle)).count();
	}

	/** Marks a copy of {@code bundle}: renames the patient and plants markers in every clinical resource. */
	static JsonNode marked(JsonNode bundle, String oldPatientId, String newPatientId, String clinicalText,
			String directIdentifier) {
		String text = JSON.writeValueAsString(bundle).replace("\"" + oldPatientId + "\"", "\"" + newPatientId + "\"")
				.replace("Patient/" + oldPatientId + "\"", "Patient/" + newPatientId + "\"");
		ObjectNode copy = (ObjectNode) JSON.readTree(text);
		for (JsonNode entry : (ArrayNode) copy.get("entry")) {
			ObjectNode r = (ObjectNode) entry.get("resource");
			if ("Patient".equals(r.get("resourceType").asString())) {
				continue;
			}
			r.putArray("identifier").addObject().put("system", "urn:synthetic:mrn").put("value", directIdentifier);
			r.putArray("note").addObject().put("text", clinicalText);
			if (r.get("subject") instanceof ObjectNode subject) {
				subject.put("display", directIdentifier);
			}
		}
		return copy;
	}

	/** Machine and build facts recorded with every run (TC-PERF-001 preconditions). */
	Map<String, Object> environment(AnvilTestChain chain) {
		Map<String, Object> env = new LinkedHashMap<>();
		env.put("recordedAt", Instant.now().toString());
		env.put("os", System.getProperty("os.name") + " " + System.getProperty("os.version") + " "
				+ System.getProperty("os.arch"));
		env.put("cpu", env("PROCESSOR_IDENTIFIER", "unknown"));
		env.put("logicalProcessors", Runtime.getRuntime().availableProcessors());
		env.put("jvmMaxHeapMiB", Runtime.getRuntime().maxMemory() / (1024 * 1024));
		env.put("java", System.getProperty("java.vendor") + " " + System.getProperty("java.version"));
		env.put("gitCommit", git("rev-parse", "HEAD"));
		env.put("gitBranch", git("rev-parse", "--abbrev-ref", "HEAD"));
		env.put("anvil", chain.raw("web3_clientVersion").asString());
		env.put("chainId", 31337);
		env.put("chainBlockAtStart", chain.startBlock);
		env.put("kubo", kuboVersion());
		env.put("acceptanceManifestSha256", sha256File(REPO.resolve("acceptance/fixtures/manifest.json")));
		env.put("storageNegativeManifestSha256", sha256File(REPO.resolve("acceptance/fixtures/storage-negative-manifest.json")));
		return env;
	}

	static String git(String... args) {
		try {
			List<String> command = new ArrayList<>(List.of("git"));
			command.addAll(List.of(args));
			Process p = new ProcessBuilder(command).directory(REPO.toFile()).redirectErrorStream(true).start();
			String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
			p.waitFor();
			return out;
		}
		catch (IOException ex) {
			return "unknown";
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			return "unknown";
		}
	}

	String kuboVersion() {
		try {
			HttpResponse<String> r = http.send(HttpRequest.newBuilder(
					URI.create(env("CC_IPFS_NODE_A_API", "http://127.0.0.1:5001") + "/api/v0/version"))
					.POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
			return JSON.readTree(r.body()).path("Version").asString();
		}
		catch (Exception ex) {
			return "unknown";
		}
	}

	static void write(String name, Object value) {
		try {
			Files.createDirectories(OUT);
			Files.writeString(OUT.resolve(name), JSON.writerWithDefaultPrettyPrinter().writeValueAsString(value));
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static void writeText(String name, String text) {
		try {
			Files.createDirectories(OUT);
			Files.writeString(OUT.resolve(name), text);
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static BigInteger credits(long n) {
		return BigInteger.valueOf(n);
	}

	/**
	 * Captures every routine log event the application emits while attached (message, arguments and the whole
	 * exception chain), so a test can scan them without anything being printed.
	 */
	static final class LogCapture extends AppenderBase<ILoggingEvent> {

		final List<String> lines = Collections.synchronizedList(new ArrayList<>());

		static LogCapture attach() {
			LoggerContext context = (LoggerContext) LoggerFactory.getILoggerFactory();
			LogCapture capture = new LogCapture();
			capture.setContext(context);
			capture.start();
			context.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME).addAppender(capture);
			return capture;
		}

		void detach() {
			LoggerContext context = (LoggerContext) LoggerFactory.getILoggerFactory();
			context.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME).detachAppender(this);
			stop();
		}

		@Override
		protected void append(ILoggingEvent event) {
			StringBuilder line = new StringBuilder().append(event.getLevel()).append(' ').append(event.getLoggerName())
					.append(' ').append(event.getFormattedMessage());
			for (IThrowableProxy t = event.getThrowableProxy(); t != null; t = t.getCause()) {
				line.append(" | ").append(t.getClassName()).append(": ").append(t.getMessage());
			}
			lines.add(line.toString());
		}

		List<String> snapshot() {
			synchronized (lines) {
				return List.copyOf(lines);
			}
		}
	}
}
