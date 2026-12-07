package com.careconsent.gateway.auth;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

import com.careconsent.gateway.ids.EvmAddress;

/**
 * Which role a verified wallet signs in with. Today a fixed configuration map (development: the Anvil
 * accounts #2–#4); the lookup is isolated here so it can later come from an on-chain or admin registry
 * without touching the sign-in flow.
 */
@Component
public class RoleDirectory {

	private final Map<EvmAddress, Role> roles;

	public RoleDirectory(AuthProperties properties) {
		Map<EvmAddress, Role> parsed = new HashMap<>();
		properties.roles().forEach((address, role) -> {
			EvmAddress key = EvmAddress.of(address);
			Role previous = parsed.put(key, role);
			if (previous != null && previous != role) {
				throw new IllegalStateException("careconsent.auth.roles maps one address to two roles");
			}
		});
		this.roles = Map.copyOf(parsed);
	}

	public Optional<Role> roleOf(EvmAddress address) {
		return Optional.ofNullable(roles.get(address));
	}
}
