package fr.familiia.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.app.ActivityManager;
import android.content.Context;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import java.io.File;
import java.util.concurrent.CancellationException;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class LocalLlmNativeCancellationDeviceTest {
    private static final long MIN_AVAILABLE_BEFORE_LOAD_BYTES = 1792L * 1024 * 1024;
    private static final long MIN_AVAILABLE_AFTER_LOAD_BYTES = 512L * 1024 * 1024;
    private static final String SYNTHETIC_PROMPT =
        "<|im_start|>user\nRéponds uniquement avec le mot « prêt ».\n<|im_end|>\n"
            + "<|im_start|>assistant\n<think>\n\n</think>\n\n";

    @Test
    public void cancellationIsObservedBeforeOpeningSyntheticModelPath() {
        LocalLlmNative.resetCancel();
        LocalLlmNative.cancel();
        try {
            LocalLlmNative.load("synthetic-model-does-not-exist.gguf", 4096, 2);
            fail("Expected cancellation before attempting to open a model.");
        } catch (CancellationException expected) {
            // The JNI bridge must observe the latched signal before model I/O.
        } finally {
            LocalLlmNative.resetCancel();
        }
    }

    @Test
    public void missingSyntheticModelPathReportsNativeLoadError() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        File modelFile = new File(context.getCacheDir(), "missing-qwen-" + System.nanoTime() + ".gguf");
        assertFalse("Synthetic model path unexpectedly exists.", modelFile.exists());

        LocalLlmNative.resetCancel();
        try {
            LocalLlmNative.load(modelFile.getAbsolutePath(), 4096, 2);
            fail("Expected native loading to reject a missing model file.");
        } catch (IllegalStateException expected) {
            assertEquals("Le fichier du modèle est illisible.", expected.getMessage());
        } finally {
            LocalLlmNative.release();
            LocalLlmNative.resetCancel();
        }
    }

    @Test
    public void cancellationInterruptsActiveNativeGenerationWithSyntheticPrompt() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        ActivityManager activityManager =
            (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        assertNotNull("Activity manager is unavailable.", activityManager);
        ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
        activityManager.getMemoryInfo(memoryInfo);
        Assume.assumeTrue("Less than 1.75 GiB is available before loading Qwen.",
            memoryInfo.availMem >= MIN_AVAILABLE_BEFORE_LOAD_BYTES);

        ModelDownloader downloader = new ModelDownloader(context, () -> {});
        File modelFile = downloader.modelFile();
        assertTrue("The verified Q8 model is not present.", modelFile.isFile());
        assertEquals(ModelDownloader.SIZE_BYTES, modelFile.length());

        LocalLlmNative.resetCancel();
        assertTrue(LocalLlmNative.load(modelFile.getAbsolutePath(), 4096, 2));
        activityManager.getMemoryInfo(memoryInfo);
        if (memoryInfo.availMem < MIN_AVAILABLE_AFTER_LOAD_BYTES) {
            LocalLlmNative.release();
            Assume.assumeTrue("Less than 512 MiB remains available after loading Qwen; generation was not started.",
                false);
        }

        ExecutorService executor = Executors.newSingleThreadExecutor();
        GenerationCancellationState cancellationState = new GenerationCancellationState();
        long requestId = cancellationState.begin(LocalLlmNative::resetCancel);
        Future<byte[]> generation = null;
        try {
            assertTrue("A generation is unexpectedly active.", requestId != 0);
            CountDownLatch started = new CountDownLatch(1);
            generation = executor.submit(() -> {
                started.countDown();
                return LocalLlmNative.generate(SYNTHETIC_PROMPT, "", 64, 0.2f, 0.9f, 42);
            });
            assertTrue("Native generation did not start.", started.await(5, TimeUnit.SECONDS));
            Thread.sleep(800);
            assertEquals(requestId, cancellationState.cancel(LocalLlmNative::cancel));
            assertTrue(cancellationState.isCancelled(requestId));
            try {
                generation.get(30, TimeUnit.SECONDS);
                fail("Expected cancellation during native generation.");
            } catch (ExecutionException error) {
                assertTrue("JNI did not report CancellationException.",
                    error.getCause() instanceof CancellationException);
            }
            assertFalse(cancellationState.complete(requestId));
        } finally {
            cancellationState.finish(requestId);
            LocalLlmNative.cancel();
            executor.shutdownNow();
            LocalLlmNative.release();
        }
    }
}
