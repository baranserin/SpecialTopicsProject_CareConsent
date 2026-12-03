package com.careconsent.gateway.chain;

import java.io.IOException;
import java.math.BigInteger;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;

import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.DefaultBlockParameter;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.core.Response;
import org.web3j.protocol.core.methods.request.Transaction;
import org.web3j.protocol.core.methods.response.EthBlock;
import org.web3j.protocol.core.methods.response.EthCall;
import org.web3j.protocol.core.methods.response.EthChainId;
import org.web3j.protocol.core.methods.response.EthEstimateGas;
import org.web3j.protocol.core.methods.response.EthGasPrice;
import org.web3j.protocol.core.methods.response.EthGetTransactionReceipt;
import org.web3j.protocol.core.methods.response.EthSendTransaction;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.tx.RawTransactionManager;

import com.careconsent.gateway.ids.Bytes32;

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

	/**
	 * Signs and sends a contract transaction with the gateway key, then waits for its receipt.
	 *
	 * <ol>
	 * <li>simulate it with {@code eth_call} from the signer: a revert stops here and nothing is sent;</li>
	 * <li>estimate gas (+20 %) and read the gas price;</li>
	 * <li>sign locally for {@link #expectedChainId} (EIP-155) and send the raw transaction; the key never
	 * leaves the process;</li>
	 * <li>poll the receipt until {@code receiptTimeout}: only a mined receipt with status 1 counts as
	 * confirmed. A failed receipt is replayed to name the custom error.</li>
	 * </ol>
	 * Synchronised so that two gateway transactions never race for the same nonce.
	 *
	 * @throws ChainRevertException if the simulation or the mined transaction reverted
	 * @throws ChainUnavailableException if the node fails or the receipt does not arrive in time; the
	 *         transaction may still be mined later, so the caller must treat the outcome as unknown
	 */
	synchronized ConfirmedTransaction transact(String operation, Credentials signer, String to, String data,
			Duration receiptTimeout, Duration pollInterval) {
		verifyChainId();
		String from = signer.getAddress();
		call(operation, from, to, data, DefaultBlockParameterName.LATEST);

		EthEstimateGas estimate = send(operation, () -> web3j.ethEstimateGas(
				Transaction.createEthCallTransaction(from, to, data)).send(), true);
		BigInteger gasLimit = estimate.getAmountUsed().multiply(BigInteger.valueOf(6)).divide(BigInteger.valueOf(5));
		EthGasPrice gasPrice = send("eth_gasPrice", () -> web3j.ethGasPrice().send());

		RawTransactionManager manager = new RawTransactionManager(web3j, signer, expectedChainId);
		EthSendTransaction sent = send(operation, () -> manager.sendTransaction(gasPrice.getGasPrice(), gasLimit, to, data,
				BigInteger.ZERO, false), true);
		String hash = sent.getTransactionHash();
		if (hash == null) {
			throw new ChainUnavailableException(operation + " was not accepted by the node");
		}

		TransactionReceipt receipt = awaitReceipt(operation, hash, receiptTimeout, pollInterval);
		if (!receipt.isStatusOK()) {
			throw new ChainRevertException(operation, replayRevert(operation, from, to, data, receipt.getBlockNumber()));
		}
		return new ConfirmedTransaction(Bytes32.fromHex(hash), receipt.getBlockNumber().longValueExact());
	}

	private TransactionReceipt awaitReceipt(String operation, String hash, Duration timeout, Duration pollInterval) {
		long deadline = System.nanoTime() + timeout.toNanos();
		while (true) {
			EthGetTransactionReceipt response = send("eth_getTransactionReceipt",
					() -> web3j.ethGetTransactionReceipt(hash).send());
			Optional<TransactionReceipt> receipt = response.getTransactionReceipt();
			if (receipt.isPresent() && receipt.get().getBlockNumber() != null) {
				return receipt.get();
			}
			if (System.nanoTime() >= deadline) {
				throw new ChainUnavailableException(operation + " was not mined within " + timeout
						+ "; its outcome is unknown");
			}
			try {
				Thread.sleep(pollInterval.toMillis());
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
				throw new ChainUnavailableException("interrupted while waiting for " + operation);
			}
		}
	}

	/** Re-runs a failed transaction against the state just before its block to learn the error name. */
	private String replayRevert(String operation, String from, String to, String data, BigInteger minedIn) {
		BigInteger parent = minedIn.signum() > 0 ? minedIn.subtract(BigInteger.ONE) : minedIn;
		try {
			call(operation, from, to, data, DefaultBlockParameter.valueOf(parent));
		}
		catch (ChainRevertException ex) {
			return ex.errorName();
		}
		catch (ChainUnavailableException ex) {
			return RevertDecoder.UNKNOWN;
		}
		return RevertDecoder.UNKNOWN;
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
