package com.careconsent.gateway.crypto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;

import org.junit.jupiter.api.Test;

class EnvelopeCodecTest {

	private static final byte[] NONCE = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12 };

	private static SealedPayload payload(int ciphertextLength) {
		byte[] body = new byte[ciphertextLength + SealedPayload.TAG_LENGTH];
		Arrays.fill(body, (byte) 0x5a);
		return new SealedPayload(NONCE, body);
	}

	@Test
	void writesTheDocumentedLayout() {
		byte[] envelope = EnvelopeCodec.encode(payload(3));

		assertThat(envelope).hasSize(5 + 12 + 3 + 16);
		assertThat(Arrays.copyOfRange(envelope, 0, 4)).containsExactly('C', 'C', 'E', '1');
		assertThat(envelope[4]).isEqualTo((byte) 0x01);
		assertThat(Arrays.copyOfRange(envelope, 5, 17)).containsExactly(NONCE);
	}

	@Test
	void roundTrips() {
		SealedPayload original = payload(100);
		assertThat(EnvelopeCodec.decode(EnvelopeCodec.encode(original))).isEqualTo(original);
	}

	@Test
	void acceptsTheSmallestValidEnvelope() {
		byte[] envelope = EnvelopeCodec.encode(payload(0));
		assertThat(envelope).hasSize(EnvelopeCodec.OVERHEAD);
		assertThat(EnvelopeCodec.decode(envelope).ciphertextAndTag()).hasSize(16);
	}

	@Test
	void rejectsWrongMagic() {
		byte[] envelope = EnvelopeCodec.encode(payload(8));
		envelope[3] = '2';
		assertThatThrownBy(() -> EnvelopeCodec.decode(envelope))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("magic");
	}

	@Test
	void rejectsUnknownFormatVersion() {
		byte[] envelope = EnvelopeCodec.encode(payload(8));
		envelope[4] = 0x02;
		assertThatThrownBy(() -> EnvelopeCodec.decode(envelope))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("version");
	}

	@Test
	void rejectsTruncatedAndMissingInput() {
		byte[] envelope = EnvelopeCodec.encode(payload(0));
		assertThatThrownBy(() -> EnvelopeCodec.decode(Arrays.copyOf(envelope, envelope.length - 1)))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("truncated");
		assertThatThrownBy(() -> EnvelopeCodec.decode(new byte[0])).isInstanceOf(IntegrityException.class);
		assertThatThrownBy(() -> EnvelopeCodec.decode(null)).isInstanceOf(IntegrityException.class);
	}

	@Test
	void rejectsOversizedInput() {
		assertThatThrownBy(() -> EnvelopeCodec.decode(new byte[EnvelopeCodec.MAX_LENGTH + 1]))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("maximum");
	}

	@Test
	void sealedPayloadIsImmutableAndValidated() {
		byte[] nonce = NONCE.clone();
		SealedPayload sealed = new SealedPayload(nonce, new byte[16]);
		nonce[0] = 99;
		sealed.nonce()[1] = 99;
		assertThat(sealed.nonce()).containsExactly(NONCE);

		assertThatThrownBy(() -> new SealedPayload(new byte[11], new byte[16]))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new SealedPayload(NONCE, new byte[15]))
				.isInstanceOf(IllegalArgumentException.class);
		assertThat(sealed.toString()).doesNotContain("[B@");
	}
}
