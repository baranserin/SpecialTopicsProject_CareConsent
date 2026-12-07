package com.careconsent.gateway.auth;

import java.time.Instant;

import com.careconsent.gateway.ids.EvmAddress;

/**
 * A signed-in wallet: the principal of every authenticated request. Holds no secret; the bearer token
 * that refers to it is kept only as a hash by {@link SessionStore}.
 */
public record WalletSession(EvmAddress address, Role role, long chainId, Instant signedInAt, Instant expiresAt) {
}
