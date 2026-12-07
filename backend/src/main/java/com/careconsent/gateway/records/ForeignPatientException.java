package com.careconsent.gateway.records;

/**
 * The bundle describes a different patient than the one the signed-in wallet is bound to, or a patient
 * already bound to another wallet (TC-IMP-003). Nothing is stored. Maps to 403 {@code DENIED}.
 */
public class ForeignPatientException extends RuntimeException {

	public ForeignPatientException() {
		super("bundle patient is not the signed-in wallet's patient");
	}
}
