package fr.familiia.app;

import android.system.ErrnoException;
import android.system.Os;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

@CapacitorPlugin(name = "FaceVault")
public class FaceVaultPlugin extends Plugin {
    private static final int MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024;
    private static final int MAX_PLAINTEXT_BYTES = 1024 * 1024;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final FaceVaultCrypto crypto = new FaceVaultCrypto();

    @PluginMethod
    public void loadSnapshot(PluginCall call) {
        execute(call, () -> {
            try {
                String snapshot = readSnapshot();
                JSObject result = new JSObject();
                result.put("snapshot", snapshot == null ? JSONObject.NULL : snapshot);
                call.resolve(result);
            } catch (IOException error) {
                call.reject("Impossible de lire le fichier du coffre.", "STORAGE_READ_FAILED");
            }
        });
    }

    @PluginMethod
    public void saveSnapshot(PluginCall call) {
        String snapshot = call.getString("snapshot");
        if (snapshot == null || snapshot.isEmpty()) {
            call.reject("L'instantané du coffre est requis.", "INVALID_INPUT");
            return;
        }
        byte[] bytes = snapshot.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_SNAPSHOT_BYTES) {
            call.reject("L'instantané du coffre dépasse la taille autorisée.", "INVALID_INPUT");
            return;
        }

        execute(call, () -> {
            try {
                writeSnapshot(bytes);
                call.resolve();
            } catch (IOException error) {
                call.reject("Impossible d'écrire l'instantané du coffre.", "STORAGE_WRITE_FAILED");
            }
        });
    }

    @PluginMethod
    public void seal(PluginCall call) {
        String plaintextBase64 = call.getString("plaintext");
        String context = call.getString("context");
        if (plaintextBase64 == null || context == null) {
            call.reject("Le contenu et son contexte sont requis.", "INVALID_INPUT");
            return;
        }
        if (plaintextBase64.length() > ((MAX_PLAINTEXT_BYTES + 2) / 3) * 4) {
            call.reject("La taille du contenu à protéger est invalide.", "INVALID_INPUT");
            return;
        }

        byte[] plaintext;
        try {
            plaintext = Base64.decode(plaintextBase64, Base64.NO_WRAP);
        } catch (IllegalArgumentException error) {
            call.reject("Le contenu à protéger n'est pas un Base64 valide.", "INVALID_INPUT");
            return;
        }
        if (plaintext.length == 0 || plaintext.length > MAX_PLAINTEXT_BYTES) {
            call.reject("La taille du contenu à protéger est invalide.", "INVALID_INPUT");
            return;
        }

        boolean accepted = execute(call, () -> {
            try {
                FaceVaultCrypto.EncryptedPayload encrypted = crypto.seal(plaintext, context);
                JSObject result = new JSObject();
                result.put("version", FaceVaultCrypto.ENVELOPE_VERSION);
                result.put("iv", encrypted.iv);
                result.put("ciphertext", encrypted.ciphertext);
                call.resolve(result);
            } catch (FaceVaultCrypto.Failure error) {
                call.reject(error.getMessage(), error.code);
            } finally {
                Arrays.fill(plaintext, (byte) 0);
            }
        });
        if (!accepted) Arrays.fill(plaintext, (byte) 0);
    }

    @PluginMethod
    public void open(PluginCall call) {
        JSObject sealed = call.getObject("sealed");
        String context = call.getString("context");
        if (sealed == null || context == null) {
            call.reject("L'enveloppe et son contexte sont requis.", "INVALID_INPUT");
            return;
        }

        Integer version = sealed.getInteger("version");
        String iv = sealed.getString("iv");
        String ciphertext = sealed.getString("ciphertext");
        if (version == null || iv == null || ciphertext == null) {
            call.reject("L'enveloppe du coffre est incomplète.", "INVALID_ENVELOPE");
            return;
        }
        if (iv.length() != 16 || ciphertext.length() > (((MAX_PLAINTEXT_BYTES + 16 + 2) / 3) * 4)) {
            call.reject("L'enveloppe du coffre est invalide ou dépasse la taille autorisée.", "INVALID_ENVELOPE");
            return;
        }

        execute(call, () -> {
            byte[] plaintext = null;
            try {
                plaintext = crypto.open(version, iv, ciphertext, context);
                JSObject result = new JSObject();
                result.put("plaintext", Base64.encodeToString(plaintext, Base64.NO_WRAP));
                call.resolve(result);
            } catch (FaceVaultCrypto.Failure error) {
                call.reject(error.getMessage(), error.code);
            } finally {
                if (plaintext != null) Arrays.fill(plaintext, (byte) 0);
            }
        });
    }

    private boolean execute(PluginCall call, Runnable operation) {
        try {
            executor.execute(operation);
            return true;
        } catch (RejectedExecutionException error) {
            call.reject("Le fournisseur du coffre n'est pas disponible.", "PROVIDER_UNAVAILABLE");
            return false;
        }
    }

    private String readSnapshot() throws IOException {
        File file = snapshotFile();
        if (!file.exists()) return null;
        if (!file.isFile() || file.length() > MAX_SNAPSHOT_BYTES) {
            throw new IOException("Invalid vault snapshot file.");
        }

        try (FileInputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > MAX_SNAPSHOT_BYTES) {
                    throw new IOException("Vault snapshot exceeds the size limit.");
                }
                output.write(buffer, 0, read);
            }
            return new String(output.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private void writeSnapshot(byte[] bytes) throws IOException {
        File target = snapshotFile();
        File temporary = new File(target.getParentFile(), target.getName() + ".tmp");
        try {
            try (FileOutputStream output = new FileOutputStream(temporary, false)) {
                output.write(bytes);
                output.flush();
                output.getFD().sync();
            }
            Os.rename(temporary.getAbsolutePath(), target.getAbsolutePath());
        } catch (ErrnoException error) {
            throw new IOException("Atomic replacement of the vault snapshot failed.", error);
        } finally {
            if (temporary.exists() && !temporary.delete()) {
                throw new IOException("Unable to remove the temporary vault snapshot.");
            }
        }
    }

    private File snapshotFile() {
        return new File(getContext().getNoBackupFilesDir(), "face-vault.snapshot");
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdown();
        super.handleOnDestroy();
    }
}
