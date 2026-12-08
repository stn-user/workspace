package fr.familiia.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.fail;

import java.nio.charset.StandardCharsets;

import org.junit.Test;
import org.junit.runner.RunWith;

import androidx.test.ext.junit.runners.AndroidJUnit4;

@RunWith(AndroidJUnit4.class)
public class FaceVaultCryptoTest {
    @Test
    public void sealsWithFreshNonceAndAuthenticatesEntryContext() throws Exception {
        FaceVaultCrypto crypto = new FaceVaultCrypto();
        byte[] plaintext = "{\"engine\":\"synthetic\",\"values\":[0.25,-0.5]}".getBytes(StandardCharsets.UTF_8);

        FaceVaultCrypto.EncryptedPayload first = crypto.seal(plaintext, "profile-1/reference-1");
        FaceVaultCrypto.EncryptedPayload second = crypto.seal(plaintext, "profile-1/reference-1");

        assertNotEquals(first.iv, second.iv);
        assertArrayEquals(plaintext, crypto.open(
            FaceVaultCrypto.ENVELOPE_VERSION,
            first.iv,
            first.ciphertext,
            "profile-1/reference-1"
        ));

        try {
            crypto.open(
                FaceVaultCrypto.ENVELOPE_VERSION,
                first.iv,
                first.ciphertext,
                "profile-2/reference-1"
            );
            fail("Expected authenticated decryption to reject a different entry context.");
        } catch (FaceVaultCrypto.Failure error) {
            assertEquals("INTEGRITY_FAILURE", error.code);
        }
    }
}
