package com.careconsent.gateway.api;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.careconsent.gateway.access.NoSuchRequestException;
import com.careconsent.gateway.access.TermsAlreadyFixedException;
import com.careconsent.gateway.auth.AuthenticationFailedException;
import com.careconsent.gateway.auth.ChallengeCapacityException;
import com.careconsent.gateway.auth.UnsupportedAccountException;
import com.careconsent.gateway.chain.ChainRevertException;
import com.careconsent.gateway.records.ForeignPatientException;
import com.careconsent.gateway.records.NotYourVersionException;
import com.careconsent.gateway.release.ReleaseDeniedException;
import com.careconsent.gateway.semantic.ImportInterruptedException;
import com.careconsent.gateway.semantic.ImportRejectedException;
import com.careconsent.gateway.semantic.ImportRejectedException.ImportError;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.keys.KeyServiceException;
import com.careconsent.gateway.storage.StorageUnavailableException;

/**
 * Maps failures to the result codes of decision D14 so that invalid, tampered and unavailable stay
 * distinguishable for the client (FR-27, NFR-16), while the response never reveals why in detail.
 *
 * <ul>
 * <li>{@link ValidationFailedException}, unreadable JSON → 422 {@code VALIDATION_FAILED}</li>
 * <li>{@link IntegrityException} → 409 {@code INTEGRITY_FAILURE}</li>
 * <li>{@link StorageUnavailableException}, {@link KeyServiceException}, {@link ChainUnavailableException},
 * {@link DataAccessException} → 503 {@code UNAVAILABLE}</li>
 * <li>{@link ChainRevertException} → 403 {@code DENIED} (the contract refused, e.g. the grant was revoked
 * or expired), except a gateway that is not allowlisted, which is a deployment fault → 503</li>
 * <li>{@link AuthenticationFailedException} → 401 {@code UNAUTHENTICATED} (wallet sign-in refused)</li>
 * <li>{@link UnsupportedAccountException} → 403 {@code DENIED} (genuine wallet without a role)</li>
 * <li>{@link ChallengeCapacityException} → 503 {@code UNAVAILABLE}</li>
 * <li>{@link ImportRejectedException} → 422 {@code VALIDATION_FAILED} with the rule/field list</li>
 * <li>{@link ForeignPatientException}, {@link NotYourVersionException} → 403 {@code DENIED}</li>
 * <li>{@link NoSuchRequestException}, {@link TermsAlreadyFixedException} → 403 {@code DENIED}</li>
 * <li>{@link ReleaseDeniedException} → 403 {@code DENIED} (consent check or release eligibility failed)</li>
 * </ul>
 * Only validation messages reach the client; the others get a fixed text. Every case fails closed:
 * the handler runs instead of the normal response, so no partial result is sent.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	@ExceptionHandler(ValidationFailedException.class)
	ResponseEntity<ApiError> validation(ValidationFailedException ex) {
		return respond(HttpStatus.UNPROCESSABLE_CONTENT, ApiError.VALIDATION_FAILED, ex.getMessage());
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<ApiError> unreadable(HttpMessageNotReadableException ex) {
		return respond(HttpStatus.UNPROCESSABLE_CONTENT, ApiError.VALIDATION_FAILED, "request body is not valid JSON");
	}

	@ExceptionHandler(IntegrityException.class)
	ResponseEntity<ApiError> integrity(IntegrityException ex) {
		log.warn("Integrity check failed: {}", ex.getMessage());
		return respond(HttpStatus.CONFLICT, ApiError.INTEGRITY_FAILURE,
				"stored data failed an integrity check; nothing was released");
	}

	@ExceptionHandler({ StorageUnavailableException.class, KeyServiceException.class, ChainUnavailableException.class,
			DataAccessException.class })
	ResponseEntity<ApiError> unavailable(RuntimeException ex) {
		log.warn("Dependency unavailable ({}): {}", ex.getClass().getSimpleName(),
				ex instanceof DataAccessException ? "database error" : ex.getMessage());
		return respond(HttpStatus.SERVICE_UNAVAILABLE, ApiError.UNAVAILABLE,
				"a required service is unavailable; nothing was stored or released");
	}

	@ExceptionHandler(ChainRevertException.class)
	ResponseEntity<ApiError> chainRevert(ChainRevertException ex) {
		log.warn("Chain refused: {}", ex.getMessage());
		if ("UnauthorizedGateway".equals(ex.errorName())) {
			return respond(HttpStatus.SERVICE_UNAVAILABLE, ApiError.UNAVAILABLE,
					"a required service is unavailable; nothing was stored or released");
		}
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED, "the consent contracts refused the operation; nothing was released");
	}

	@ExceptionHandler(AuthenticationFailedException.class)
	ResponseEntity<ApiError> signInFailed(AuthenticationFailedException ex) {
		return respond(HttpStatus.UNAUTHORIZED, ApiError.UNAUTHENTICATED,
				"wallet sign-in failed; request a new challenge and sign it again");
	}

	@ExceptionHandler(UnsupportedAccountException.class)
	ResponseEntity<ApiError> unsupportedAccount(UnsupportedAccountException ex) {
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED, "this wallet has no role on this gateway");
	}

	@ExceptionHandler(ChallengeCapacityException.class)
	ResponseEntity<ApiError> challengeCapacity(ChallengeCapacityException ex) {
		return respond(HttpStatus.SERVICE_UNAVAILABLE, ApiError.UNAVAILABLE,
				"sign-in is temporarily unavailable; try again shortly");
	}

	/** 503 body of an interrupted bundle import (IR-04): counts and opaque versionIds already stored, no clinical fields. */
	public record ImportInterruption(String code, String message, int storedCount, int totalCount,
			List<String> storedVersionIds) {
	}

	@ExceptionHandler(ImportInterruptedException.class)
	ResponseEntity<ImportInterruption> importInterrupted(ImportInterruptedException ex) {
		log.warn("Bundle import interrupted after {}/{} version(s)", ex.storedCount(), ex.totalCount());
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(new ImportInterruption(ApiError.UNAVAILABLE, ex.getMessage(), ex.storedCount(), ex.totalCount(),
						ex.storedVersionIds().stream().map(id -> id.toHex()).toList()));
	}

	/** 422 body of a rejected import: the usual code and message plus every violated rule. */
	public record ImportRejection(String code, String message, List<ImportError> errors) {
	}

	@ExceptionHandler(ImportRejectedException.class)
	ResponseEntity<ImportRejection> importRejected(ImportRejectedException ex) {
		return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT).body(new ImportRejection(ApiError.VALIDATION_FAILED,
				"the bundle failed import validation; nothing was stored", ex.errors()));
	}

	@ExceptionHandler(ForeignPatientException.class)
	ResponseEntity<ApiError> foreignPatient(ForeignPatientException ex) {
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED,
				"this bundle describes a different patient than the signed-in wallet; nothing was stored");
	}

	@ExceptionHandler(NotYourVersionException.class)
	ResponseEntity<ApiError> notYourVersion(NotYourVersionException ex) {
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED, "no such version for this patient");
	}

	@ExceptionHandler(NoSuchRequestException.class)
	ResponseEntity<ApiError> noSuchRequest(NoSuchRequestException ex) {
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED, "no such request for this account");
	}

	@ExceptionHandler(TermsAlreadyFixedException.class)
	ResponseEntity<ApiError> termsFixed(TermsAlreadyFixedException ex) {
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED,
				"the terms of this research request are already fixed and cannot change");
	}

	@ExceptionHandler(ReleaseDeniedException.class)
	ResponseEntity<ApiError> releaseDenied(ReleaseDeniedException ex) {
		log.info("Release refused: {}", ex.reason());
		return respond(HttpStatus.FORBIDDEN, ApiError.DENIED, "the release is not permitted; nothing was released");
	}

	private static ResponseEntity<ApiError> respond(HttpStatus status, String code, String message) {
		return ResponseEntity.status(status).body(new ApiError(code, message));
	}
}
