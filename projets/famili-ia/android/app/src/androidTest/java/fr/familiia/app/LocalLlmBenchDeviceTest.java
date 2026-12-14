package fr.familiia.app;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Banc natif de la Phase 7bis (voie A) : un modèle, un prompt fixe, une passe à froid puis N passes à chaud.
 * Mesure prefill/génération par run, PSS (avant chargement, pic, après libération), état thermique, fréquences,
 * défauts de page majeurs et variante CPU réellement active. Piloté par scripts/bench-local-llm.mjs.
 */
@RunWith(AndroidJUnit4.class)
public class LocalLlmBenchDeviceTest {
    private static final String TAG = "LocalLlmBench";

    /** Instantané des conditions de l'appareil. */
    private static JSONObject conditions(Context context) throws Exception {
        JSONObject json = new JSONObject();
        Intent battery = context.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (battery != null) {
            json.put("batteryTempC", battery.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE) / 10.0);
            json.put("batteryLevel", battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1));
            json.put("plugged", battery.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
        }
        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        json.put("thermalStatus", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && power != null
            ? power.getCurrentThermalStatus() : -1);
        json.put("memAvailableKb", readKey("/proc/meminfo", "MemAvailable:"));
        json.put("swapFreeKb", readKey("/proc/meminfo", "SwapFree:"));
        json.put("majorFaults", majorFaults());
        json.put("pswpin", readKey("/proc/vmstat", "pswpin"));
        json.put("pswpout", readKey("/proc/vmstat", "pswpout"));
        JSONArray freqs = new JSONArray();
        int cores = Runtime.getRuntime().availableProcessors();
        for (int cpu = 0; cpu < cores; cpu++) {
            freqs.put(readLong("/sys/devices/system/cpu/cpu" + cpu + "/cpufreq/scaling_cur_freq"));
        }
        json.put("cpuCurFreqKhz", freqs);
        return json;
    }

    private static long readLong(String path) {
        try (BufferedReader reader = new BufferedReader(new FileReader(path))) {
            String line = reader.readLine();
            return line == null ? -1 : Long.parseLong(line.trim());
        } catch (Exception error) {
            return -1;
        }
    }

    /** Valeur d'une ligne « clé: valeur kB » ou « clé valeur » ; -1 si illisible. */
    private static long readKey(String path, String key) {
        try (BufferedReader reader = new BufferedReader(new FileReader(path))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.startsWith(key)) {
                    String[] parts = line.substring(key.length()).trim().split("\\s+");
                    return Long.parseLong(parts[0]);
                }
            }
        } catch (Exception error) {
            return -1;
        }
        return -1;
    }

    private static long majorFaults() {
        try (BufferedReader reader = new BufferedReader(new FileReader("/proc/self/stat"))) {
            String line = reader.readLine();
            String[] fields = line.substring(line.lastIndexOf(')') + 2).split(" ");
            return Long.parseLong(fields[9]);
        } catch (Exception error) {
            return -1;
        }
    }

    /** PSS du processus (le moteur natif y tourne) depuis smaps_rollup, en kB. */
    private static JSONObject memory() throws Exception {
        JSONObject json = new JSONObject();
        json.put("pssKb", readKey("/proc/self/smaps_rollup", "Pss:"));
        json.put("pssAnonKb", readKey("/proc/self/smaps_rollup", "Pss_Anon:"));
        json.put("pssFileKb", readKey("/proc/self/smaps_rollup", "Pss_File:"));
        json.put("swapPssKb", readKey("/proc/self/smaps_rollup", "SwapPss:"));
        return json;
    }

    /** Échantillonne en continu pic de PSS, minimum de mémoire disponible et statut thermique maximal. */
    private static final class PeakSampler extends Thread {
        private final PowerManager power;
        volatile boolean running = true;
        volatile long peakPssKb = 0;
        volatile long minAvailableKb = Long.MAX_VALUE;
        volatile int maxThermal = 0;

        PeakSampler(Context context) {
            power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        }

        @Override
        public void run() {
            while (running) {
                peakPssKb = Math.max(peakPssKb, readKey("/proc/self/smaps_rollup", "Pss:"));
                long available = readKey("/proc/meminfo", "MemAvailable:");
                if (available >= 0) minAvailableKb = Math.min(minAvailableKb, available);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && power != null) {
                    maxThermal = Math.max(maxThermal, power.getCurrentThermalStatus());
                }
                try {
                    Thread.sleep(500);
                } catch (InterruptedException ignored) {
                    return;
                }
            }
        }
    }

    private static double perSecond(long tokens, long millis) {
        return millis > 0 ? Math.round(tokens / (millis / 1000.0) * 100.0) / 100.0 : -1;
    }

    private static int intArg(Bundle arguments, String name, int fallback) {
        String value = arguments.getString(name);
        return value == null ? fallback : Integer.parseInt(value);
    }

    /** Attend la durée de refroidissement minimale puis que la batterie repasse sous le seuil, dans la limite fixée. */
    private static boolean cooldown(Context context, int minimumSeconds, double startMaxC, int maxWaitSeconds) throws Exception {
        SystemClock.sleep(minimumSeconds * 1000L);
        long waited = minimumSeconds;
        while (conditions(context).optDouble("batteryTempC", 0) > startMaxC) {
            if (waited >= maxWaitSeconds) return false;
            SystemClock.sleep(15_000);
            waited += 15;
        }
        return true;
    }

    private static JSONObject measureRun(Context context, String name, String prompt, String grammar, int maxTokens,
        boolean includeResponse) throws Exception {
        JSONObject run = new JSONObject();
        run.put("name", name);
        JSONObject pre = conditions(context);
        PeakSampler sampler = new PeakSampler(context);
        sampler.start();
        long startedAt = SystemClock.elapsedRealtime();
        byte[] output = LocalLlmNative.generate(prompt, grammar, maxTokens, 0.0f, 0.9f, 42);
        long wallMs = SystemClock.elapsedRealtime() - startedAt;
        sampler.running = false;
        sampler.join(2_000);
        JSONObject post = conditions(context);
        long[] metrics = LocalLlmNative.lastGenerationMetrics();
        assertNotNull("Métriques natives indisponibles.", metrics);
        run.put("wallMs", wallMs);
        run.put("promptTokens", metrics[0]);
        run.put("generatedTokens", metrics[1]);
        run.put("prefillMs", metrics[2]);
        run.put("firstTokenMs", metrics[3]);
        run.put("decodeMs", metrics[4]);
        run.put("prefillTokensPerSecond", perSecond(metrics[0], metrics[2]));
        run.put("decodeTokensPerSecond", perSecond(metrics[1], metrics[4]));
        String response = output == null ? "" : new String(output, StandardCharsets.UTF_8);
        run.put("outputChars", response.length());
        if (includeResponse) run.put("response", response);
        run.put("peakPssKb", sampler.peakPssKb);
        run.put("minAvailableKb", sampler.minAvailableKb == Long.MAX_VALUE ? -1 : sampler.minAvailableKb);
        run.put("maxThermalDuringRun", sampler.maxThermal);
        run.put("majorFaultsDelta", post.optLong("majorFaults") - pre.optLong("majorFaults"));
        run.put("pswpinDelta", post.optLong("pswpin") - pre.optLong("pswpin"));
        run.put("pswpoutDelta", post.optLong("pswpout") - pre.optLong("pswpout"));
        run.put("pre", pre);
        run.put("post", post);
        Log.i(TAG, name + " wall=" + wallMs + "ms prefill=" + run.get("prefillTokensPerSecond") + " t/s decode="
            + run.get("decodeTokensPerSecond") + " t/s");
        return run;
    }

    private static JSONObject measureRun(Context context, String name, String prompt, String grammar, int maxTokens)
        throws Exception {
        return measureRun(context, name, prompt, grammar, maxTokens, false);
    }

    @Test
    public void runBench() throws Exception {
        Bundle arguments = InstrumentationRegistry.getArguments();
        String modelPath = arguments.getString("modelPath");
        String promptBase64 = arguments.getString("promptBase64");
        Assume.assumeTrue("modelPath et promptBase64 sont requis.", modelPath != null && promptBase64 != null);
        assertTrue("Modèle absent.", new File(modelPath).isFile());
        String grammarBase64 = arguments.getString("grammarBase64");
        String prompt = new String(Base64.decode(promptBase64, Base64.NO_WRAP), StandardCharsets.UTF_8);
        String grammar = grammarBase64 == null || grammarBase64.isEmpty() ? ""
            : new String(Base64.decode(grammarBase64, Base64.NO_WRAP), StandardCharsets.UTF_8);
        int warmRuns = intArg(arguments, "warmRuns", 5);
        int maxTokens = intArg(arguments, "maxTokens", 192);
        int cores = Runtime.getRuntime().availableProcessors();
        int threads = intArg(arguments, "threads", Math.max(2, Math.min(6, cores - 1)));
        int cooldownSeconds = intArg(arguments, "cooldownSeconds", 90);
        int maxCooldownWait = intArg(arguments, "maxCooldownWaitSeconds", 600);
        double startMaxC = intArg(arguments, "startMaxTempTenthsC", 340) / 10.0;
        String override = arguments.getString("variantOverride");
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();

        JSONObject out = new JSONObject();
        out.put("modelPath", new File(modelPath).getName());
        out.put("modelBytes", new File(modelPath).length());
        out.put("threads", threads);
        out.put("maxTokens", maxTokens);
        out.put("grammar", !grammar.isEmpty());
        out.put("cores", cores);
        out.put("startMaxTempC", startMaxC);
        out.put("startConditions", conditions(context));
        out.put("memoryBeforeLoad", memory());
        if (override != null && !override.isEmpty()) LocalLlmNative.setVariantOverride(override);
        out.put("variant", new JSONObject(LocalLlmNative.initBackends()));
        out.put("systemInfo", LocalLlmNative.systemInfo());

        JSONArray runs = new JSONArray();
        try {
            LocalLlmNative.resetCancel();
            long loadStarted = SystemClock.elapsedRealtime();
            assertTrue("Chargement du modèle impossible.", LocalLlmNative.load(modelPath, 4096, threads));
            out.put("loadMs", SystemClock.elapsedRealtime() - loadStarted);
            out.put("memoryAfterLoad", memory());
            runs.put(measureRun(context, "cold", prompt, grammar, maxTokens));
            for (int i = 1; i <= warmRuns; i++) {
                boolean cool = cooldown(context, cooldownSeconds, startMaxC, maxCooldownWait);
                JSONObject run = measureRun(context, "warm" + i, prompt, grammar, maxTokens);
                run.put("startedCool", cool);
                runs.put(run);
            }
        } finally {
            LocalLlmNative.release();
            LocalLlmNative.resetCancel();
        }
        SystemClock.sleep(3_000);
        out.put("memoryAfterRelease", memory());
        out.put("endConditions", conditions(context));
        out.put("runs", runs);
        Bundle result = new Bundle();
        result.putString("benchJson", out.toString());
        InstrumentationRegistry.getInstrumentation().sendStatus(0, result);
    }

    @Test
    public void runComparison() throws Exception {
        Bundle arguments = InstrumentationRegistry.getArguments();
        String modelPath = arguments.getString("modelPath");
        String promptsPath = arguments.getString("promptsPath");
        Assume.assumeTrue("modelPath et promptsPath sont requis.",
            modelPath != null && promptsPath != null);
        assertTrue("Modèle absent.", new File(modelPath).isFile());
        File promptsFile = new File(promptsPath);
        assertTrue("Fichier de prompts absent.", promptsFile.isFile());

        StringBuilder promptsJson = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
            new InputStreamReader(new FileInputStream(promptsFile), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) promptsJson.append(line);
        }
        JSONArray prompts = new JSONArray(promptsJson.toString());
        assertTrue("La campagne doit fournir exactement 10 prompts.", prompts.length() == 10);
        int maxTokens = intArg(arguments, "maxTokens", 192);
        int threads = intArg(arguments, "threads",
            Math.max(2, Math.min(6, Runtime.getRuntime().availableProcessors() - 1)));
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();

        JSONObject out = new JSONObject();
        out.put("modelPath", new File(modelPath).getName());
        out.put("modelBytes", new File(modelPath).length());
        out.put("threads", threads);
        out.put("maxTokens", maxTokens);
        out.put("startConditions", conditions(context));
        out.put("memoryBeforeLoad", memory());
        out.put("variant", new JSONObject(LocalLlmNative.initBackends()));
        out.put("systemInfo", LocalLlmNative.systemInfo());

        JSONArray runs = new JSONArray();
        try {
            LocalLlmNative.resetCancel();
            long loadStarted = SystemClock.elapsedRealtime();
            assertTrue("Chargement du modèle impossible.", LocalLlmNative.load(modelPath, 4096, threads));
            out.put("loadMs", SystemClock.elapsedRealtime() - loadStarted);
            out.put("memoryAfterLoad", memory());

            for (int i = 0; i < prompts.length(); i++) {
                JSONObject promptSpec = prompts.getJSONObject(i);
                String prompt = new String(Base64.decode(promptSpec.getString("promptBase64"), Base64.NO_WRAP),
                    StandardCharsets.UTF_8);
                String grammarBase64 = promptSpec.optString("grammarBase64", "");
                String grammar = grammarBase64.isEmpty() ? ""
                    : new String(Base64.decode(grammarBase64, Base64.NO_WRAP), StandardCharsets.UTF_8);
                JSONObject run = measureRun(context, promptSpec.getString("id"), prompt, grammar, maxTokens, true);
                run.put("category", promptSpec.getString("category"));
                run.put("question", promptSpec.getString("question"));
                runs.put(run);
            }
        } finally {
            LocalLlmNative.release();
            LocalLlmNative.resetCancel();
        }

        SystemClock.sleep(3_000);
        out.put("memoryAfterRelease", memory());
        out.put("endConditions", conditions(context));
        out.put("runs", runs);
        Bundle result = new Bundle();
        result.putString("comparisonJson", out.toString());
        InstrumentationRegistry.getInstrumentation().sendStatus(0, result);
    }
}
