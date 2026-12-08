package fr.familiia.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.UnrecoverableKeyException;
import java.util.Arrays;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class FaceVaultCrypto {
    static final int ENVELOPE_VERSION = 1;
    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "familiia.face-vault.aes-gcm.v1";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final int MAX_PLAINTEXT_BYTES = 1024 * 1024;
    private static final int MAX_CONTEXT_BYTES = 512;

    static final class EncryptedPayload {
        final String iv;
        final String ciphertext;

        EncryptedPayload(String iv, String ciphertext) {
            this.iv = iv;
            this.ciphertext = ciphertext;
        }
    }

    static final class Failure extends Exception {
        final String code;

        Failure(String code, String message) {
            super(message);
            this.code = code;
        }

        Failure(String code, String message, Throwable cause) {
            super(message, cause);
            this.code = code;
        }
    }

    EncryptedPayload seal(byte[] plaintext, String context) throws Failure {
        validateInput(plaintext, context);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, loadOrCreateKey());
            cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
            byte[] ciphertext = cipher.doFinal(plaintext);
            byte[] iv = cipher.getIV();
            if (iv == null || iv.length != IV_BYTES) {
                throw new GeneralSecurityException("Android Keystore returned an invalid GCM nonce.");
            }
            return new EncryptedPayload(
                Base64.encodeToString(iv, Base64.NO_WRAP),
                Base64.encodeToString(ciphertext, Base64.NO_WRAP)
            );
        } catch (GeneralSecurityException | IOException error) {
            throw new Failure("SEAL_FAILED", "Le scellement du gabarit a échoué.", error);
        }
    }

    byte[] open(int version, String ivBase64, String ciphertextBase64, String context) throws Failure {
        validateContext(context);
        if (version != ENVELOPE_VERSION || ivBase64 == null || ciphertextBase64 == null) {
            throw new Failure("INVALID_ENVELOPE", "L'enveloppe du coffre est invalide.");
        }

        byte[] iv;
        byte[] ciphertext;
        try {
            iv = Base64.decode(ivBase64, Base64.NO_WRAP);
            ciphertext = Base64.decode(ciphertextBase64, Base64.NO_WRAP);
        } catch (IllegalArgumentException error) {
            throw new Failure("INVALID_ENVELOPE", "L'enveloppe du coffre est invalide.", error);
        }
        if (iv.length != IV_BYTES || ciphertext.length < TAG_BITS / 8
            || ciphertext.length > MAX_PLAINTEXT_BYTES + TAG_BITS / 8) {
            throw new Failure("INVALID_ENVELOPE", "L'enveloppe du coffre est invalide.");
        }

        SecretKey key = loadExistingKey();
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
            byte[] plaintext = cipher.doFinal(ciphertext);
            if (plaintext.length > MAX_PLAINTEXT_BYTES) {
                Arrays.fill(plaintext, (byte) 0);
                throw new Failure("INVALID_ENVELOPE", "Le contenu déchiffré dépasse la taille autorisée.");
            }
            return plaintext;
        } catch (AEADBadTagException error) {
            throw new Failure("INTEGRITY_FAILURE", "L'authentification du contenu du coffre a échoué.", error);
        } catch (GeneralSecurityException error) {
            throw new Failure("OPEN_FAILED", "L'ouverture du gabarit a échoué.", error);
        }
    }

    private static void validateInput(byte[] plaintext, String context) throws Failure {
        validateContext(context);
        if (plaintext == null || plaintext.length == 0 || plaintext.length > MAX_PLAINTEXT_BYTES) {
            throw new Failure("INVALID_INPUT", "La taille du contenu à protéger est invalide.");
        }
    }

    private static void validateContext(String context) throws Failure {
        if (context == null || context.isEmpty() || context.length() > MAX_CONTEXT_BYTES
            || context.getBytes(StandardCharsets.UTF_8).length > MAX_CONTEXT_BYTES) {
            throw new Failure("INVALID_INPUT", "Le contexte d'authentification est invalide.");
        }
    }

    private static SecretKey loadOrCreateKey() throws GeneralSecurityException, IOException, Failure {
        KeyStore keyStore = loadKeyStore();
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return loadKey(keyStore);
        }

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER);
        KeyGenParameterSpec parameters = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setUserAuthenticationRequired(false)
            .build();
        generator.init(parameters);
        return generator.generateKey();
    }

    private static SecretKey loadExistingKey() throws Failure {
        try {
            KeyStore keyStore = loadKeyStore();
            if (!keyStore.containsAlias(KEY_ALIAS)) {
                throw new Failure("KEY_UNAVAILABLE", "La clé du coffre est absente ; un nouvel enrôlement sera nécessaire.");
            }
            return loadKey(keyStore);
        } catch (GeneralSecurityException | IOException error) {
            throw new Failure("KEY_UNAVAILABLE", "La clé du coffre est indisponible.", error);
        }
    }

    private static KeyStore loadKeyStore() throws GeneralSecurityException, IOException {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER);
        keyStore.load(null);
        return keyStore;
    }

    private static SecretKey loadKey(KeyStore keyStore) throws GeneralSecurityException {
        try {
            java.security.Key key = keyStore.getKey(KEY_ALIAS, null);
            if (!(key instanceof SecretKey)) {
                throw new UnrecoverableKeyException("The face-vault key is unavailable.");
            }
            return (SecretKey) key;
        } catch (UnrecoverableKeyException error) {
            throw error;
        }
    }
}
