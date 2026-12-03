package com.careconsent.gateway.chain;

import java.io.IOException;
import java.math.BigInteger;
import java.util.Locale;

import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.DefaultBlockParameter;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.core.Response;
import org.web3j.protocol.core.methods.request.Transaction;
import org.web3j.protocol.core.methods.response.EthBlock;
import org.web3j.protocol.core.methods.response.EthCall;
import org.web3j.protocol.core.methods.response.EthChainId;

/**
 * The JSON-RPC calls the adapter makes, with uniform failure handling:
 * <ul>
 * <li>no answer, a timeout or an HTTP error → {@link ChainUnavailableException};</li>
 * <li>a revert → {@link ChainRevertException} with the custom error name from the ABIs;</li>
 * <li>a node that reports another chain id → {@link ChainUnavailableException}, before any call.</li>
 * </ul>
 * Nothing here logs request or response bodies.
 */
class ChainRpc {

	/** JSON-RPC error code nodes use for "execution reverted". */
	private static final int EXECUTION_REVERTED = 3;

	final Web3j web3j;

	final long expectedChainId;

	final RevertDecoder reverts;

	private volatile boolean chainIdVerified;

	ChainRpc(Web3j web3j, long expectedChainId, RevertDecoder reverts) {
		this.web3j = web3j;
		this.expectedChainId = expectedChainId;
		this.reverts = reverts;
	}

	/** Fails closed unless the node is the configured chain (31337 in development). Checked once. */
	void verifyChainId() {
		if (chainIdVerified) {
			return;
		}
		EthChainId response = send("eth_chainId", () -> web3j.ethChainId().send());
		BigInteger actual = response.getChainId();
		if (actual == null || actual.longValue() != expectedChainId) {
			throw new ChainUnavailableException("the node reports chain id " + actual + ", expected " + expectedChainId);
		}
		chainIdVerified = true;
	}

	/** Number and timestamp of the latest block. */
	ChainTime latestBlock() {
		verifyChainId();
		EthBlock response = send("eth_getBlockByNumber", () -> web3j.ethGetBlockByNumber(DefaultBlockParameterName.LATEST, false).send());
		EthBlock.Block block = response.getBlock();
		if (block == null || block.getNumber() == null || block.getTimestamp() == null) {
			throw new ChainUnavailableException("the node returned no latest block");
		}
		return new ChainTime(block.getNumber().longValueExact(), block.getTimestamp().longValueExact());
	}

	/**
	 * Executes a read-only call against the state of {@code block}.
	 *
	 * @param from caller address used for the simulation, or null
	 * @param operation {@code Contract.function}, used in exception messages
	 * @return the return data as {@code 0x}-prefixed hex
	 */
	String call(String operation, String from, String to, String data, DefaultBlockParameter block) {
		verifyChainId();
		EthCall response = send(operation, () -> web3j.ethCall(Transaction.createEthCallTransaction(from, to, data), block).send(),
				true);
		return response.getValue();
	}

	interface RpcCall<T extends Response<?>> {
		T send() throws IOException;
	}

	<T extends Response<?>> T send(String operation, RpcCall<T> call) {
		return send(operation, call, false);
	}

	/**
	 * Runs one request. A JSON-RPC error is a revert when the node says so (code 3 or "revert" in the
	 * message) and {@code mayRevert} is set; every other error means the chain is unavailable.
	 */
	<T extends Response<?>> T send(String operation, RpcCall<T> call, boolean mayRevert) {
		T response;
		try {
			response = call.send();
		}
		catch (IOException | RuntimeException ex) {
			throw new ChainUnavailableException("chain request " + operation + " failed (" + ex.getClass().getSimpleName() + ")", ex);
		}
		if (response == null) {
			throw new ChainUnavailableException("chain request " + operation + " got no response");
		}
		if (response.hasError()) {
			Response.Error error = response.getError();
			if (mayRevert && isRevert(error)) {
				throw new ChainRevertException(operation, reverts.errorName(error.getData(), error.getMessage()));
			}
			throw new ChainUnavailableException("chain request " + operation + " was rejected by the node (code " + error.getCode() + ")");
		}
		return response;
	}

	static boolean isRevert(Response.Error error) {
		String message = error.getMessage() == null ? "" : error.getMessage().toLowerCase(Locale.ROOT);
		return error.getCode() == EXECUTION_REVERTED || message.contains("revert");
	}
}
