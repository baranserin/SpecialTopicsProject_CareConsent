package com.careconsent.gateway.release;

import java.io.IOException;
import java.io.OutputStream;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

/**
 * Sends a prepared release body, the only place where clinical bytes leave the gateway. Called only after
 * the receipt is anchored. It reports whether the write completed; a broken connection after the first byte
 * means the delivery is unconfirmed, because part of the body may already have reached the recipient.
 */
@Component
public class ResponseTransmitter {

	private final JsonMapper json = JsonMapper.builder().build();

	/** @return true if the whole body was written and flushed to the transport */
	public boolean send(HttpServletResponse response, Object body) {
		byte[] bytes = json.writeValueAsBytes(body);
		response.setStatus(HttpServletResponse.SC_OK);
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setContentLength(bytes.length);
		try {
			OutputStream out = response.getOutputStream();
			write(out, bytes);
			out.flush();
			response.flushBuffer();
			return true;
		}
		catch (IOException ex) {
			return false;
		}
	}

	/** Test seam: a subclass may break the transport part-way. */
	protected void write(OutputStream out, byte[] bytes) throws IOException {
		out.write(bytes);
	}
}
