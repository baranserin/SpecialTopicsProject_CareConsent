package com.careconsent.gateway.chain;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.Type;
import org.web3j.crypto.Hash;
import org.web3j.utils.Numeric;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import tools.jackson.databind.json.JsonMapper;

/**
 * The functions and custom errors of one contract, read from its ABI file in {@code contracts/abi}
 * (on the classpath as {@code abi/<Contract>.json}). The adapter never hard-codes a signature: every
 * call is encoded and decoded from these definitions, so an ABI change in the contracts module shows up
 * as a startup failure or a test failure here instead of as wrongly decoded data.
 *
 * <p>Struct return values ({@code getVersion}, {@code getGrant}, …) are decoded as their flattened
 * fields. That is only correct for structs whose fields are all static, which is checked when the
 * ABI is loaded.
 */
public final class ContractAbi {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	/** One function: its canonical signature, selector, input types and flattened output types. */
	public record AbiFunction(String name, String signature, String selector, List<String> inputTypes,
			List<String> outputTypes, boolean view, boolean decodable) {
	}

	/** One custom error: canonical signature and 4-byte selector ({@code 0x} + 8 hex digits). */
	public record AbiError(String name, String signature, String selector) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Entry(String type, String name, List<Param> inputs, List<Param> outputs, String stateMutability) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Param(String name, String type, List<Param> components) {
	}

	private final String contract;

	private final Map<String, AbiFunction> functions;

	private final List<AbiError> errors;

	private ContractAbi(String contract, Map<String, AbiFunction> functions, List<AbiError> errors) {
		this.contract = contract;
		this.functions = functions;
		this.errors = errors;
	}

	/** Loads {@code abi/<contract>.json} from the classpath. */
	public static ContractAbi load(String contract) {
		String resource = "abi/" + contract + ".json";
		try (InputStream in = ContractAbi.class.getClassLoader().getResourceAsStream(resource)) {
			if (in == null) {
				throw new IllegalStateException("ABI " + resource + " is not on the classpath (built from contracts/abi)");
			}
			return parse(contract, new String(in.readAllBytes(), StandardCharsets.UTF_8));
		}
		catch (IOException ex) {
			throw new IllegalStateException("cannot read ABI " + resource, ex);
		}
	}

	static ContractAbi parse(String contract, String json) {
		Entry[] entries = JSON.readValue(json, Entry[].class);
		Map<String, AbiFunction> functions = new LinkedHashMap<>();
		List<AbiError> errors = new ArrayList<>();
		for (Entry entry : entries) {
			if ("function".equals(entry.type())) {
				String signature = signature(entry.name(), entry.inputs());
				List<String> inputs = entry.inputs().stream().map(ContractAbi::canonical).toList();
				List<String> outputs = new ArrayList<>();
				boolean decodable = flatten(entry.outputs(), outputs, true);
				AbiFunction function = new AbiFunction(entry.name(), signature, selector(signature), inputs,
						List.copyOf(outputs), "view".equals(entry.stateMutability()) || "pure".equals(entry.stateMutability()),
						decodable);
				if (functions.putIfAbsent(entry.name(), function) != null) {
					throw new IllegalStateException(contract + " overloads " + entry.name() + "; the adapter expects unique names");
				}
			}
			else if ("error".equals(entry.type())) {
				String signature = signature(entry.name(), entry.inputs());
				errors.add(new AbiError(entry.name(), signature, selector(signature)));
			}
		}
		return new ContractAbi(contract, Collections.unmodifiableMap(functions), List.copyOf(errors));
	}

	public String contract() {
		return contract;
	}

	public List<AbiError> errors() {
		return errors;
	}

	/** The named function; fails if the ABI does not have it. */
	public AbiFunction function(String name) {
		AbiFunction function = functions.get(name);
		if (function == null) {
			throw new IllegalStateException(contract + " ABI has no function " + name);
		}
		return function;
	}

	/**
	 * Checks that the ABI has {@code name} with exactly these parameter and return types. Called once
	 * at startup for every function the adapter uses.
	 */
	public void require(String name, List<String> inputTypes, List<String> outputTypes) {
		AbiFunction function = function(name);
		if (!function.inputTypes().equals(inputTypes) || !function.outputTypes().equals(outputTypes)
				|| !function.decodable()) {
			throw new IllegalStateException(contract + "." + name + " in contracts/abi is " + function.signature()
					+ " -> " + function.outputTypes() + "; the adapter expects (" + String.join(",", inputTypes) + ") -> "
					+ outputTypes);
		}
	}

	/** ABI-encodes a call: 4-byte selector followed by the arguments, as {@code 0x}-prefixed hex. */
	public String encode(String name, List<Type> args) {
		AbiFunction function = function(name);
		if (args.size() != function.inputTypes().size()) {
			throw new IllegalArgumentException(contract + "." + name + " takes " + function.inputTypes().size() + " arguments");
		}
		for (int i = 0; i < args.size(); i++) {
			String actual = args.get(i).getTypeAsString();
			if (!actual.equals(function.inputTypes().get(i))) {
				throw new IllegalArgumentException(contract + "." + name + " argument " + i + " must be "
						+ function.inputTypes().get(i) + ", not " + actual);
			}
		}
		String data = FunctionEncoder.encode(new Function(name, args, List.of()));
		if (!data.startsWith(function.selector())) {
			throw new IllegalStateException("encoded selector of " + contract + "." + name + " does not match its ABI");
		}
		return data;
	}

	/**
	 * Decodes the return data of {@code name}.
	 *
	 * @throws ChainUnavailableException if there is no return data (no contract at the address) or it
	 *         is too short for the declared outputs
	 */
	@SuppressWarnings({ "rawtypes", "unchecked" })
	public List<Type> decode(String name, String returnData) {
		AbiFunction function = function(name);
		if (!function.decodable()) {
			throw new IllegalStateException(contract + "." + name + " returns a dynamic struct the adapter cannot decode");
		}
		int expectedBytes = 32 * function.outputTypes().size();
		if (returnData == null || Numeric.hexStringToByteArray(returnData).length < expectedBytes) {
			throw new ChainUnavailableException(contract + "." + name
					+ " returned no data; are the contracts deployed at the configured address?");
		}
		List<TypeReference<Type>> refs = new ArrayList<>();
		try {
			for (String type : function.outputTypes()) {
				refs.add((TypeReference) TypeReference.makeTypeReference(type));
			}
		}
		catch (ClassNotFoundException ex) {
			throw new IllegalStateException("unsupported ABI type in " + contract + "." + name, ex);
		}
		return FunctionReturnDecoder.decode(returnData, refs);
	}

	private static String signature(String name, List<Param> inputs) {
		return name + "(" + String.join(",", inputs.stream().map(ContractAbi::canonical).toList()) + ")";
	}

	/** Canonical ABI type: {@code tuple} becomes {@code (t1,t2,…)}, as the selector hash requires. */
	private static String canonical(Param param) {
		if (param.type().startsWith("tuple")) {
			String inner = "(" + String.join(",", param.components().stream().map(ContractAbi::canonical).toList()) + ")";
			return inner + param.type().substring("tuple".length());
		}
		return param.type();
	}

	/**
	 * Appends the flattened output types; returns false if a struct holds a dynamic field (then the
	 * flat decoding would be wrong). A dynamic top-level output is fine.
	 */
	private static boolean flatten(List<Param> params, List<String> out, boolean topLevel) {
		boolean ok = true;
		for (Param param : params) {
			if ("tuple".equals(param.type())) {
				ok &= flatten(param.components(), out, false);
			}
			else {
				if (!topLevel && isDynamic(param.type())) {
					ok = false;
				}
				out.add(param.type());
			}
		}
		return ok;
	}

	private static boolean isDynamic(String type) {
		return type.equals("string") || type.equals("bytes") || type.contains("[") || type.startsWith("tuple");
	}

	private static String selector(String signature) {
		return Numeric.toHexString(Hash.sha3(signature.getBytes(StandardCharsets.US_ASCII)), 0, 4, true);
	}
}
