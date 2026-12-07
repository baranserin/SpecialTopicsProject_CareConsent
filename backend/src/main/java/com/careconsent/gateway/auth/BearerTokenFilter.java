package com.careconsent.gateway.auth;

import java.io.IOException;
import java.util.List;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Turns {@code Authorization: Bearer <token>} into an authenticated {@link WalletSession} principal with
 * authority {@code ROLE_<ROLE>}. A missing, unknown or expired token leaves the request anonymous, and the
 * security chain then answers 401 for anything that is not public. Created by SecurityConfig, never as a
 * bean of its own, so it runs only inside the security filter chain.
 */
public class BearerTokenFilter extends OncePerRequestFilter {

	private static final String PREFIX = "Bearer ";

	private final SessionStore sessions;

	public BearerTokenFilter(SessionStore sessions) {
		this.sessions = sessions;
	}

	/** Extracts the raw token from the {@code Authorization} header, or null. */
	public static String bearerToken(HttpServletRequest request) {
		String header = request.getHeader("Authorization");
		if (header == null || !header.regionMatches(true, 0, PREFIX, 0, PREFIX.length())) {
			return null;
		}
		return header.substring(PREFIX.length()).trim();
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		sessions.find(bearerToken(request)).ifPresent(session -> {
			SecurityContext context = SecurityContextHolder.getContextHolderStrategy().createEmptyContext();
			context.setAuthentication(new WalletAuthentication(session));
			SecurityContextHolder.getContextHolderStrategy().setContext(context);
		});
		chain.doFilter(request, response);
	}

	/** Authentication whose principal is the signed-in wallet. */
	public static final class WalletAuthentication extends AbstractAuthenticationToken {

		private final WalletSession session;

		WalletAuthentication(WalletSession session) {
			super(List.of(new SimpleGrantedAuthority(session.role().authority())));
			this.session = session;
			setAuthenticated(true);
		}

		@Override
		public Object getCredentials() {
			return null;
		}

		@Override
		public WalletSession getPrincipal() {
			return session;
		}

		@Override
		public String getName() {
			return session.address().toString();
		}
	}
}
