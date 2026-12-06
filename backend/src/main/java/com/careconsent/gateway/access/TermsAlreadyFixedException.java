package com.careconsent.gateway.access;

/** Research terms are immutable once stored; different terms for the same request are refused (403). */
public class TermsAlreadyFixedException extends RuntimeException {

	public TermsAlreadyFixedException() {
		super("the terms of this research request are already fixed and cannot change");
	}
}
