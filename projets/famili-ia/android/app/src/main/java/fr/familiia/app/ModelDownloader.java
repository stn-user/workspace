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
    static final String MODEL_NAME = "Qwen3-1.7B-Q8_0";
    private static final String FILE_NAME = "Qwen3-1.7B-Q8_0.gguf";
    // Révision figée du dépôt : tout changement du fichier distant échoue à la vérification SHA-256.
    private static final String URL_SOURCE =
        "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf";
    static final long SIZE_BYTES = 1_834_426_016L;
    private static final String SHA256 = "061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a";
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

    interface DownloadEnvironment {
        boolean isUnmeteredWifi();
        long availableBytes(File directory);
        HttpURLConnection openConnection(URL url) throws IOException;
    }

    private final long expectedSize;
    private final String expectedSha256;
    private final String sourceUrl;
    private final long freeSpaceMargin;
    private final DownloadEnvironment environment;
    private final Listener listener;
    private final File modelFile;
    private final File partFile;
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile State state;
    private volatile long downloadedBytes;
    private volatile String message = "";
    private Thread worker;

    ModelDownloader(Context context, Listener listener) {
        Context applicationContext = context.getApplicationContext();
        this.listener = listener;
        this.expectedSize = SIZE_BYTES;
        this.expectedSha256 = SHA256;
        this.sourceUrl = URL_SOURCE;
        this.freeSpaceMargin = FREE_SPACE_MARGIN;
        this.environment = new AndroidDownloadEnvironment(applicationContext);
        File directory = new File(applicationContext.getFilesDir(), "models");
        directory.mkdirs();
        modelFile = new File(directory, FILE_NAME);
        partFile = new File(directory, FILE_NAME + ".part");
        initializeState();
    }

    ModelDownloader(File directory, Listener listener, long expectedSize, String expectedSha256,
                    String sourceUrl, long freeSpaceMargin, DownloadEnvironment environment) {
        this.listener = listener;
        this.expectedSize = expectedSize;
        this.expectedSha256 = expectedSha256;
        this.sourceUrl = sourceUrl;
        this.freeSpaceMargin = freeSpaceMargin;
        this.environment = environment;
        directory.mkdirs();
        modelFile = new File(directory, FILE_NAME);
        partFile = new File(directory, FILE_NAME + ".part");
        initializeState();
    }

    private void initializeState() {
        if (modelFile.length() == expectedSize) {
            state = State.READY;
            downloadedBytes = expectedSize;
        } else {
            state = State.ABSENT;
            downloadedBytes = partFile.length();
        }
    }

    private static final class AndroidDownloadEnvironment implements DownloadEnvironment {
        private final Context context;

        AndroidDownloadEnvironment(Context context) {
            this.context = context;
        }

        @Override
        public boolean isUnmeteredWifi() {
            ConnectivityManager manager =
                (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (manager == null) return false;
            Network network = manager.getActiveNetwork();
            NetworkCapabilities capabilities = network == null ? null : manager.getNetworkCapabilities(network);
            return capabilities != null
                && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
                && (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                    || capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
        }

        @Override
        public long availableBytes(File directory) {
            return new StatFs(directory.getAbsolutePath()).getAvailableBytes();
        }

        @Override
        public HttpURLConnection openConnection(URL url) throws IOException {
            return (HttpURLConnection) url.openConnection();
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
        if (!environment.isUnmeteredWifi()) {
            update(State.WAITING_WIFI, "En attente d'une connexion Wi-Fi.");
            return;
        }
        cancelled.set(false);
        worker = new Thread(this::download, "familiia-model-download");
        worker.start();
    }

    /** Appelé quand le réseau change : reprend seulement si l'on attendait le Wi-Fi. */
    void onNetworkChanged() {
        if (state == State.WAITING_WIFI && environment.isUnmeteredWifi()) start();
    }

    void stop() {
        cancelled.set(true);
    }

    private void update(State next, String text) {
        state = next;
        message = text == null ? "" : text;
        listener.onChange();
    }

    private void download() {
        try {
            long offset = partFile.exists() ? partFile.length() : 0;
            if (offset > expectedSize) {
                partFile.delete();
                offset = 0;
            }
            long free = environment.availableBytes(modelFile.getParentFile());
            if (free < expectedSize - offset + freeSpaceMargin) {
                update(State.ERROR, "Espace de stockage insuffisant pour télécharger le modèle.");
                return;
            }
            downloadedBytes = offset;
            update(State.DOWNLOADING, "");
            if (offset < expectedSize && !transfer(offset)) return;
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
            long expectedLength = expectedSize - (resumed ? offset : 0);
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
                        if (!environment.isUnmeteredWifi()) {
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
            if (partFile.length() != expectedSize) {
                update(State.ERROR, "Le modèle téléchargé est incomplet ; la reprise est possible.");
                return false;
            }
            return true;
        } finally {
            connection.disconnect();
        }
    }

    private HttpURLConnection open(long offset) throws IOException {
        URL url = new URL(sourceUrl);
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            HttpURLConnection connection = environment.openConnection(url);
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
        if (!expectedSha256.contentEquals(hex)) {
            partFile.delete();
            downloadedBytes = 0;
            update(State.ERROR, "Le modèle téléchargé ne correspond pas à l'empreinte attendue ; il a été supprimé.");
            return;
        }
        if (!partFile.renameTo(modelFile)) {
            update(State.ERROR, "Le modèle vérifié n'a pas pu être enregistré.");
            return;
        }
        downloadedBytes = expectedSize;
        update(State.READY, "");
    }
}
