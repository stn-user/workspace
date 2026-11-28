package fr.familiia.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.StatFs;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Télécharge le modèle Qwen3 uniquement en Wi-Fi non limité, reprend un fichier partiel et ne le
 * publie qu'après vérification de sa taille et de son empreinte SHA-256. Aucune donnée personnelle
 * n'est envoyée : seul un GET anonyme est émis.
 */
final class ModelDownloader {
    static final String MODEL_NAME = "Qwen3-1.7B-Q4_K_M";
    private static final String FILE_NAME = "Qwen3-1.7B-Q4_K_M.gguf";
    // Révision figée du dépôt : tout changement du fichier distant échoue à la vérification SHA-256.
    private static final String URL_SOURCE =
        "https://huggingface.co/lmstudio-community/Qwen3-1.7B-GGUF/resolve/e5e31bf4d96de5da2ce124fa86673f0be7c82346/Qwen3-1.7B-Q4_K_M.gguf";
    static final long SIZE_BYTES = 1_282_439_328L;
    private static final String SHA256 = "e0801cbda7e2f3fd00bea4d73b53b422b14b13aa130e778f6414b6b641920b7e";
    private static final long FREE_SPACE_MARGIN = 300L * 1024 * 1024;
    private static final int MAX_REDIRECTS = 5;

    enum State {
        ABSENT("absent"),
        WAITING_WIFI("waiting-wifi"),
        DOWNLOADING("downloading"),
        VERIFYING("verifying"),
        READY("ready"),
        ERROR("error");

        final String id;

        State(String id) {
            this.id = id;
        }
    }

    interface Listener {
        void onChange();
    }

    private final Context context;
    private final Listener listener;
    private final File modelFile;
    private final File partFile;
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile State state;
    private volatile long downloadedBytes;
    private volatile String message = "";
    private Thread worker;

    ModelDownloader(Context context, Listener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
        File directory = new File(this.context.getFilesDir(), "models");
        directory.mkdirs();
        modelFile = new File(directory, FILE_NAME);
        partFile = new File(directory, FILE_NAME + ".part");
        if (modelFile.length() == SIZE_BYTES) {
            state = State.READY;
            downloadedBytes = SIZE_BYTES;
        } else {
            state = State.ABSENT;
            downloadedBytes = partFile.length();
        }
    }

    State state() {
        return state;
    }

    long downloadedBytes() {
        return downloadedBytes;
    }

    String message() {
        return message;
    }

    File modelFile() {
        return modelFile;
    }

    synchronized void start() {
        if (state == State.READY || (worker != null && worker.isAlive())) return;
        if (!isUnmeteredWifi()) {
            update(State.WAITING_WIFI, "En attente d'une connexion Wi-Fi.");
            return;
        }
        cancelled.set(false);
        worker = new Thread(this::download, "familiia-model-download");
        worker.start();
    }

    /** Appelé quand le réseau change : reprend seulement si l'on attendait le Wi-Fi. */
    void onNetworkChanged() {
        if (state == State.WAITING_WIFI && isUnmeteredWifi()) start();
    }

    void stop() {
        cancelled.set(true);
    }

    private void update(State next, String text) {
        state = next;
        message = text == null ? "" : text;
        listener.onChange();
    }

    private boolean isUnmeteredWifi() {
        ConnectivityManager manager = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (manager == null) return false;
        Network network = manager.getActiveNetwork();
        NetworkCapabilities capabilities = network == null ? null : manager.getNetworkCapabilities(network);
        return capabilities != null
            && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
            && (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
    }

    private void download() {
        try {
            long offset = partFile.exists() ? partFile.length() : 0;
            if (offset > SIZE_BYTES) {
                partFile.delete();
                offset = 0;
            }
            long free = new StatFs(modelFile.getParent()).getAvailableBytes();
            if (free < SIZE_BYTES - offset + FREE_SPACE_MARGIN) {
                update(State.ERROR, "Espace de stockage insuffisant pour télécharger le modèle.");
                return;
            }
            downloadedBytes = offset;
            update(State.DOWNLOADING, "");
            if (offset < SIZE_BYTES && !transfer(offset)) return;
            verifyAndPublish();
        } catch (IOException error) {
            update(State.ERROR, "Téléchargement interrompu : " + error.getMessage());
        } catch (Exception error) {
            update(State.ERROR, "Téléchargement impossible : " + error.getMessage());
        }
    }

    /** @return true si le fichier partiel est complet, false si le transfert s'est arrêté. */
    private boolean transfer(long offset) throws IOException {
        HttpURLConnection connection = open(offset);
        try {
            int code = connection.getResponseCode();
            boolean resumed = code == HttpURLConnection.HTTP_PARTIAL;
            if (code != HttpURLConnection.HTTP_OK && !resumed) {
                update(State.ERROR, "Le serveur du modèle a refusé la demande (HTTP " + code + ").");
                return false;
            }
            if (resumed && !String.valueOf(connection.getHeaderField("Content-Range"))
                    .startsWith("bytes " + offset + "-")) {
                update(State.ERROR, "Le serveur du modèle a renvoyé une reprise incohérente.");
                return false;
            }
            long expectedLength = SIZE_BYTES - (resumed ? offset : 0);
            long announced = connection.getContentLengthLong();
            if (announced != -1 && announced != expectedLength) {
                update(State.ERROR, "La taille annoncée du modèle ne correspond pas à celle attendue.");
                return false;
            }
            if (!resumed) downloadedBytes = 0;
            byte[] buffer = new byte[64 * 1024];
            long lastNetworkCheck = System.nanoTime();
            long lastNotification = lastNetworkCheck;
            try (InputStream input = connection.getInputStream();
                 FileOutputStream output = new FileOutputStream(partFile, resumed)) {
                int read;
                while ((read = input.read(buffer)) != -1) {
                    if (cancelled.get()) {
                        update(State.ABSENT, "Téléchargement arrêté.");
                        return false;
                    }
                    output.write(buffer, 0, read);
                    downloadedBytes += read;
                    long now = System.nanoTime();
                    if (now - lastNetworkCheck > 1_000_000_000L) {
                        lastNetworkCheck = now;
                        if (!isUnmeteredWifi()) {
                            update(State.WAITING_WIFI, "Téléchargement en pause : le Wi-Fi n'est plus disponible.");
                            return false;
                        }
                    }
                    if (now - lastNotification > 500_000_000L) {
                        lastNotification = now;
                        listener.onChange();
                    }
                }
            }
            if (partFile.length() != SIZE_BYTES) {
                update(State.ERROR, "Le modèle téléchargé est incomplet ; la reprise est possible.");
                return false;
            }
            return true;
        } finally {
            connection.disconnect();
        }
    }

    private HttpURLConnection open(long offset) throws IOException {
        URL url = new URL(URL_SOURCE);
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(15_000);
            connection.setReadTimeout(30_000);
            connection.setRequestProperty("User-Agent", "Famili-IA-Android");
            if (offset > 0) connection.setRequestProperty("Range", "bytes=" + offset + "-");
            int code = connection.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String location = connection.getHeaderField("Location");
                connection.disconnect();
                if (location == null) throw new IOException("Redirection sans destination.");
                url = new URL(url, location);
                if (!"https".equals(url.getProtocol())) throw new IOException("Redirection non sécurisée refusée.");
                continue;
            }
            return connection;
        }
        throw new IOException("Trop de redirections.");
    }

    private void verifyAndPublish() throws Exception {
        update(State.VERIFYING, "");
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (FileInputStream input = new FileInputStream(partFile)) {
            byte[] buffer = new byte[1024 * 1024];
            int read;
            while ((read = input.read(buffer)) != -1) digest.update(buffer, 0, read);
        }
        StringBuilder hex = new StringBuilder();
        for (byte value : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", value));
        if (!SHA256.contentEquals(hex)) {
            partFile.delete();
            downloadedBytes = 0;
            update(State.ERROR, "Le modèle téléchargé ne correspond pas à l'empreinte attendue ; il a été supprimé.");
            return;
        }
        if (!partFile.renameTo(modelFile)) {
            update(State.ERROR, "Le modèle vérifié n'a pas pu être enregistré.");
            return;
        }
        downloadedBytes = SIZE_BYTES;
        update(State.READY, "");
    }
}
