package fr.familiia.facebench;

import android.app.Activity;
import android.app.ActivityManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Debug;
import android.util.Log;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Banc d'essai isolé : charge une page locale (serveur en boucle) dans un WebView,
 * bloque et compte toute requête hors boucle locale, et enregistre les résultats agrégés.
 * Aucune photo, aucun gabarit ni identifiant n'est journalisé.
 */
public class BenchActivity extends Activity {
    private static final String TAG = "FaceBench";
    private static final String DEFAULT_URL = "http://127.0.0.1:5199/bench-android/web/bench.html";
    private static final Set<String> LOCAL_HOSTS = new TreeSet<>(Arrays.asList("127.0.0.1", "localhost"));

    private final AtomicInteger externalRequests = new AtomicInteger();
    private final Set<String> externalOrigins = Collections.synchronizedSet(new TreeSet<String>());
    private final AtomicInteger rendererGone = new AtomicInteger();
    private volatile int worstTrimLevel = 0;
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 27) {
            // Le banc doit rester visible et actif même si l'écran s'était mis en veille.
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        WebView.setWebContentsDebuggingEnabled(true);

        webView = new WebView(this);
        setContentView(webView);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.addJavascriptInterface(new Bridge(), "FaceBench");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                if (host != null && LOCAL_HOSTS.contains(host)) return null;
                externalRequests.incrementAndGet();
                // Seuls schéma et hôte sont conservés, jamais le chemin ni la requête.
                externalOrigins.add(request.getUrl().getScheme() + "://" + host);
                Log.w(TAG, "EXTERNAL_REQUEST_BLOCKED " + request.getUrl().getScheme() + "://" + host);
                return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked",
                        Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                rendererGone.incrementAndGet();
                Log.e(TAG, "RENDER_PROCESS_GONE crashed=" + detail.didCrash());
                return true;
            }
        });

        String query = getIntent().getStringExtra("query");
        String url = getIntent().getStringExtra("url");
        if (url == null) url = DEFAULT_URL;
        // « , » remplace « & » dans l'extra : « & » est interprété par le shell distant d'adb.
        webView.loadUrl(query == null ? url : url + "?" + query.replace(',', '&'));
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level > worstTrimLevel) worstTrimLevel = level;
        Log.i(TAG, "TRIM_MEMORY level=" + level);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    private class Bridge {
        @JavascriptInterface
        public String deviceInfo() {
            ActivityManager manager = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            manager.getMemoryInfo(info);
            return "{\"manufacturer\":" + quote(Build.MANUFACTURER)
                    + ",\"model\":" + quote(Build.MODEL)
                    + ",\"androidRelease\":" + quote(Build.VERSION.RELEASE)
                    + ",\"sdk\":" + Build.VERSION.SDK_INT
                    + ",\"abis\":" + quote(String.join(",", Build.SUPPORTED_ABIS))
                    + ",\"totalMemKb\":" + (info.totalMem / 1024)
                    + ",\"availMemKbAtStart\":" + (info.availMem / 1024)
                    + ",\"lowMemoryThresholdKb\":" + (info.threshold / 1024)
                    + ",\"lowRamDevice\":" + manager.isLowRamDevice() + "}";
        }

        @JavascriptInterface
        public String nativeMemory() {
            Debug.MemoryInfo memory = new Debug.MemoryInfo();
            Debug.getMemoryInfo(memory);
            return "{\"totalPssKb\":" + memory.getTotalPss()
                    + ",\"nativeHeapKb\":" + (Debug.getNativeHeapAllocatedSize() / 1024)
                    + ",\"dalvikPssKb\":" + memory.dalvikPss + "}";
        }

        @JavascriptInterface
        public String stability() {
            return "{\"externalRequestCount\":" + externalRequests.get()
                    + ",\"externalOrigins\":" + quote(externalOrigins.toString())
                    + ",\"rendererGoneCount\":" + rendererGone.get()
                    + ",\"worstTrimMemoryLevel\":" + worstTrimLevel + "}";
        }

        @JavascriptInterface
        public void log(String message) {
            Log.i(TAG, message);
        }

        @JavascriptInterface
        public void saveResult(String name, String json) {
            try {
                File directory = new File(getFilesDir(), "results");
                if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("mkdir");
                File target = new File(directory, name.replaceAll("[^A-Za-z0-9_.-]", "_") + ".json");
                try (FileOutputStream output = new FileOutputStream(target)) {
                    output.write(json.getBytes(StandardCharsets.UTF_8));
                }
                Log.i(TAG, "BENCH_RESULT_SAVED " + target.getName());
            } catch (Exception error) {
                Log.e(TAG, "BENCH_RESULT_FAILED " + error.getClass().getSimpleName());
            }
        }
    }

    private static String quote(String value) {
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }
}
