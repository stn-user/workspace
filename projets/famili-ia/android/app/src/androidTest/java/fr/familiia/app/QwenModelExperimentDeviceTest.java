package fr.familiia.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Bundle;
import android.os.Process;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import java.io.File;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import org.json.JSONObject;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class QwenModelExperimentDeviceTest {
    private static final String TAG = "QwenModelExperiment";
    private static final int DEFAULT_MAX_TOKENS = 192;
    private static final int DEFAULT_THREADS = 6;

    @Test
    public void runOneConfiguredSyntheticPrompt() throws Exception {
        Bundle arguments = InstrumentationRegistry.getArguments();
        String modelPath = arguments.getString("modelPath");
        String promptBase64 = arguments.getString("promptBase64");
        String grammarBase64 = arguments.getString("grammarBase64");
        Assume.assumeTrue("Model, prompt and grammar arguments are required.", modelPath != null
            && promptBase64 != null && grammarBase64 != null);

        int maxTokens = parseArgument(arguments, "maxTokens", DEFAULT_MAX_TOKENS);
        int threads = parseArgument(arguments, "threads", DEFAULT_THREADS);
        String scenario = arguments.getString("scenario", "synthetic");
        File model = new File(modelPath);
        assertTrue("The staged model file is unavailable.", model.isFile());

        String prompt = new String(Base64.decode(promptBase64, Base64.NO_WRAP), java.nio.charset.StandardCharsets.UTF_8);
        String grammar = new String(Base64.decode(grammarBase64, Base64.NO_WRAP), java.nio.charset.StandardCharsets.UTF_8);
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        ActivityManager activityManager =
            (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        assertNotNull("Activity manager is unavailable.", activityManager);

        AtomicInteger maxPssKb = new AtomicInteger();
        AtomicReference<RuntimeException> samplingError = new AtomicReference<>();
        int baselinePssKb = readProcessPss(activityManager);
        maxPssKb.set(baselinePssKb);
        ScheduledExecutorService sampler = Executors.newSingleThreadScheduledExecutor();
        sampler.scheduleAtFixedRate(() -> {
            try {
                maxPssKb.accumulateAndGet(readProcessPss(activityManager), Math::max);
            } catch (RuntimeException error) {
                samplingError.compareAndSet(null, error);
            }
        }, 0, 500, TimeUnit.MILLISECONDS);

        long loadMs = -1;
        try {
            LocalLlmNative.resetCancel();
            long loadStarted = SystemClock.elapsedRealtime();
            assertTrue("The staged GGUF model could not be loaded.",
                LocalLlmNative.load(model.getAbsolutePath(), 4096, threads));
            loadMs = SystemClock.elapsedRealtime() - loadStarted;

            long generationStarted = SystemClock.elapsedRealtime();
            byte[] output = LocalLlmNative.generate(prompt, grammar, maxTokens, 0.2f, 0.9f, 42);
            long wallGenerationMs = SystemClock.elapsedRealtime() - generationStarted;
            long[] metrics = LocalLlmNative.lastGenerationMetrics();
            assertNotNull("Native generation metrics are unavailable.", metrics);
            assertEquals("Unexpected native metric layout.", 5, metrics.length);
            assertTrue("Native generation returned no output.", output != null && output.length > 0);
            assertTrue("Native tokenizer returned no prompt tokens.", metrics[0] > 0);
            assertTrue("Native sampler returned no output tokens.", metrics[1] > 0 && metrics[1] <= maxTokens);
            assertTrue("Native first-token timing is unavailable.", metrics[3] >= 0);
            sampler.shutdown();
            sampler.awaitTermination(2, TimeUnit.SECONDS);

            RuntimeException error = samplingError.get();
            if (error != null) throw new IllegalStateException("PSS sampling failed.", error);
            JSONObject result = new JSONObject();
            result.put("scenario", scenario);
            result.put("model", model.getName());
            result.put("modelBytes", model.length());
            result.put("promptChars", prompt.length());
            result.put("baselinePssKb", baselinePssKb);
            result.put("promptTokens", metrics[0]);
            result.put("generatedTokens", metrics[1]);
            result.put("prefillMs", metrics[2]);
            result.put("firstNativeTokenMs", metrics[3]);
            result.put("decodeMs", metrics[4]);
            result.put("modelLoadMs", loadMs);
            result.put("generationWallMs", wallGenerationMs);
            result.put("maxSampledPssKb", maxPssKb.get());
            result.put("maxTokens", maxTokens);
            result.put("responseBase64", Base64.encodeToString(output, Base64.NO_WRAP));
            Log.i(TAG, result.toString());
        } finally {
            sampler.shutdownNow();
            LocalLlmNative.release();
            LocalLlmNative.resetCancel();
        }
    }

    private static int parseArgument(Bundle arguments, String name, int fallback) {
        String value = arguments.getString(name);
        if (value == null) return fallback;
        int parsed = Integer.parseInt(value);
        if (parsed < 1) throw new IllegalArgumentException(name + " must be positive.");
        return parsed;
    }

    private static int readProcessPss(ActivityManager activityManager) {
        android.os.Debug.MemoryInfo[] memory =
            activityManager.getProcessMemoryInfo(new int[] { Process.myPid() });
        if (memory.length == 0) throw new IllegalStateException("Process memory sample is empty.");
        return memory[0].getTotalPss();
    }
}
