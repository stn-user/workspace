package fr.familiia.app;

import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.SystemClock;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * Qwen3 local sur Android : téléchargement du modèle en Wi-Fi et génération par llama.cpp. Les
 * questions et extraits ne quittent jamais l'appareil ; le plugin n'ouvre aucune connexion pour eux.
 */
@CapacitorPlugin(name = "LocalLlm")
public class LocalLlmPlugin extends Plugin {
    private static final int CONTEXT_SIZE = 4096;
    private static final int MAX_PROMPT_CHARACTERS = 60_000;
    private static final int MAX_GENERATED_TOKENS = 1024;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final GenerationCancellationState generationCancellation = new GenerationCancellationState();
    private ModelDownloader downloader;
    private ConnectivityManager.NetworkCallback networkCallback;
    private boolean modelLoaded;

    @Override
    public void load() {
        applyDebugVariantOverride();
        downloader = new ModelDownloader(getContext(), this::publishState);
        ConnectivityManager manager =
            (ConnectivityManager) getContext().getSystemService(android.content.Context.CONNECTIVITY_SERVICE);
        if (manager != null) {
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onCapabilitiesChanged(Network network, NetworkCapabilities capabilities) {
                    downloader.onNetworkChanged();
                }
            };
            manager.registerDefaultNetworkCallback(networkCallback);
        }
    }

    private JSObject snapshot() {
        JSObject status = new JSObject();
        status.put("state", downloader.state().id);
        status.put("model", ModelDownloader.MODEL_NAME);
        status.put("downloadedBytes", downloader.downloadedBytes());
        status.put("totalBytes", ModelDownloader.SIZE_BYTES);
        status.put("message", downloader.message());
        return status;
    }

    private void publishState() {
        notifyListeners("stateChange", snapshot());
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(snapshot());
    }

    /** Mesures locales (mémoire, stockage, état thermique) utilisées par la qualification de l'IA locale. */
    @PluginMethod
    public void getResourceSnapshot(PluginCall call) {
        JSObject result = DeviceResources.snapshot(getContext());
        if (result == null) {
            call.reject("La mesure mémoire système Android est indisponible.", "MEMORY_UNAVAILABLE");
            return;
        }
        call.resolve(result);
    }

    /** Extensions CPU compilées dans le moteur natif et variante CPU sélectionnée (diagnostic de build). */
    @PluginMethod
    public void getNativeInfo(PluginCall call) {
        try {
            JSObject info = new JSObject();
            String report;
            try {
                report = LocalLlmNative.initBackends();
            } catch (IllegalStateException error) {
                call.reject(error.getMessage(), "BACKEND_UNAVAILABLE");
                return;
            }
            info.put("variant", new JSObject(report));
            info.put("systemInfo", LocalLlmNative.systemInfo());
            info.put("abi", android.os.Build.SUPPORTED_ABIS.length > 0 ? android.os.Build.SUPPORTED_ABIS[0] : "");
            call.resolve(info);
        } catch (UnsatisfiedLinkError | NoClassDefFoundError error) {
            call.reject("Le moteur natif n'est pas pris en charge par ce processeur.", "UNSUPPORTED");
        } catch (org.json.JSONException error) {
            call.reject("Rapport de variante illisible.", "GENERATION_FAILED");
        }
    }

    /**
     * Débogage uniquement : lit files/debug-cpu-variant (écrit par le banc via run-as) pour forcer, exclure ou
     * sonder des variantes CPU. Ignoré si l'application n'est pas débogable, donc inactif en production.
     */
    private void applyDebugVariantOverride() {
        boolean debuggable = (getContext().getApplicationInfo().flags
            & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (!debuggable) return;
        java.io.File file = new java.io.File(getContext().getFilesDir(), "debug-cpu-variant");
        if (!file.isFile()) return;
        try {
            String value = new String(java.nio.file.Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8).trim();
            if (!value.isEmpty()) LocalLlmNative.setVariantOverride(value);
        } catch (java.io.IOException | UnsatisfiedLinkError | NoClassDefFoundError ignored) {
            // Sans effet : la sélection automatique reste utilisée.
        }
    }

    /** Démarre ou reprend le téléchargement ; sans Wi-Fi non limité, le modèle reste en attente. */
    @PluginMethod
    public void ensureModel(PluginCall call) {
        downloader.start();
        call.resolve(snapshot());
    }

    @PluginMethod
    public void generate(PluginCall call) {
        final String prompt = call.getString("prompt", "");
        final String grammar = call.getString("grammar", "");
        final int maxTokens = call.getInt("maxTokens", 512);
        final float temperature = call.getFloat("temperature", 0.2f);
        final float topP = call.getFloat("topP", 0.9f);
        final int seed = call.getInt("seed", 42);
        if (prompt.isEmpty() || prompt.length() > MAX_PROMPT_CHARACTERS || maxTokens < 1
                || maxTokens > MAX_GENERATED_TOKENS) {
            call.reject("Demande de génération invalide.", "INVALID_REQUEST");
            return;
        }
        if (downloader.state() != ModelDownloader.State.READY) {
            call.reject("Le modèle Qwen3 mobile n'est pas prêt.", "MODEL_NOT_READY");
            return;
        }
        final long requestId;
        try {
            requestId = generationCancellation.begin(LocalLlmNative::resetCancel);
        } catch (UnsatisfiedLinkError | NoClassDefFoundError error) {
            call.reject("Qwen3 mobile n'est pas pris en charge par ce processeur.", "UNSUPPORTED");
            return;
        }
        if (requestId == 0) {
            call.reject("Une génération Qwen3 mobile est déjà en cours.", "GENERATION_IN_PROGRESS");
            return;
        }
        try {
            executor.execute(() -> {
                try {
                    if (generationCancellation.isCancelled(requestId)) {
                        throw new CancellationException();
                    }
                    long started = SystemClock.elapsedRealtime();
                    long modelLoadMs = 0;
                    if (!modelLoaded) {
                        int threads = Math.max(2, Math.min(6, Runtime.getRuntime().availableProcessors() - 1));
                        modelLoaded = LocalLlmNative.load(downloader.modelFile().getAbsolutePath(), CONTEXT_SIZE, threads);
                        modelLoadMs = SystemClock.elapsedRealtime() - started;
                    }
                    if (generationCancellation.isCancelled(requestId)) {
                        throw new CancellationException();
                    }
                    byte[] output = LocalLlmNative.generate(prompt, grammar, maxTokens, temperature, topP, seed);
                    JSObject result = new JSObject();
                    result.put("text", new String(output, StandardCharsets.UTF_8));
                    result.put("durationMs", SystemClock.elapsedRealtime() - started);
                    result.put("modelLoadMs", modelLoadMs);
                    long[] metrics = LocalLlmNative.lastGenerationMetrics();
                    if (metrics != null && metrics.length >= 5 && metrics[3] >= 0) {
                        // Première réponse utile : lecture de la consigne puis premier jeton généré.
                        result.put("generatedTokens", metrics[1]);
                        result.put("promptTokens", metrics[0]);
                        result.put("prefillMs", metrics[2]);
                        result.put("decodeMs", metrics[4]);
                        result.put("firstTokenMs", metrics[2] + metrics[3]);
                    }
                    if (!generationCancellation.complete(requestId)) {
                        throw new CancellationException();
                    }
                    call.resolve(result);
                } catch (CancellationException error) {
                    call.reject("Génération annulée.", "CANCELLED");
                } catch (UnsatisfiedLinkError | NoClassDefFoundError error) {
                    call.reject("Qwen3 mobile n'est pas pris en charge par ce processeur.", "UNSUPPORTED");
                } catch (IllegalArgumentException error) {
                    call.reject(error.getMessage(), "INVALID_REQUEST");
                } catch (IllegalStateException error) {
                    String message = error.getMessage() == null ? "" : error.getMessage();
                    if (message.startsWith("backend-unavailable")) {
                        call.reject(message, "BACKEND_UNAVAILABLE");
                    } else if (generationCancellation.isCancelled(requestId)) {
                        call.reject("Génération annulée.", "CANCELLED");
                    } else {
                        call.reject(message.isEmpty() ? "Génération impossible." : message, "GENERATION_FAILED");
                    }
                } catch (Exception error) {
                    if (generationCancellation.isCancelled(requestId)) {
                        call.reject("Génération annulée.", "CANCELLED");
                    } else {
                        call.reject(error.getMessage() == null ? "Génération impossible." : error.getMessage(), "GENERATION_FAILED");
                    }
                } finally {
                    generationCancellation.finish(requestId);
                }
            });
        } catch (RejectedExecutionException error) {
            generationCancellation.finish(requestId);
            call.reject("Le moteur Qwen3 mobile n'accepte plus de génération.", "GENERATION_FAILED");
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        try {
            generationCancellation.cancel(LocalLlmNative::cancel);
            call.resolve();
        } catch (UnsatisfiedLinkError | NoClassDefFoundError error) {
            call.reject("Impossible d'interrompre la génération Qwen3 mobile.", "CANCEL_FAILED");
        }
    }

    @Override
    protected void handleOnDestroy() {
        downloader.stop();
        ConnectivityManager manager =
            (ConnectivityManager) getContext().getSystemService(android.content.Context.CONNECTIVITY_SERVICE);
        if (manager != null && networkCallback != null) manager.unregisterNetworkCallback(networkCallback);
        executor.execute(() -> {
            try {
                LocalLlmNative.release();
            } catch (UnsatisfiedLinkError | NoClassDefFoundError ignored) {
                // La bibliothèque native n'a jamais été chargée.
            }
            modelLoaded = false;
        });
        executor.shutdown();
    }
}
