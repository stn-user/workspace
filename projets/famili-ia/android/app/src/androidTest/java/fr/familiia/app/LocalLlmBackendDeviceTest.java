package fr.familiia.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.os.Bundle;
import android.util.Base64;
import android.util.Log;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import java.nio.charset.StandardCharsets;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Sélection de la variante CPU ggml et repli (Phase 7bis, lot B). Chaque scénario s'exécute dans un processus
 * neuf (voir scripts/bench-local-llm.mjs) car le backend CPU ne peut pas être déchargé après un succès.
 * Arguments : variantOverride (« nom », « -nom », « -* », « probe-all »), expectFailure, modelPath + prompt.
 */
@RunWith(AndroidJUnit4.class)
public class LocalLlmBackendDeviceTest {
    private static final String TAG = "LocalLlmBackend";

    private static void publish(String key, String value) {
        Bundle bundle = new Bundle();
        bundle.putString(key, value);
        InstrumentationRegistry.getInstrumentation().sendStatus(0, bundle);
        Log.i(TAG, key + "=" + value);
    }

    private static void applyOverride(Bundle arguments) {
        String override = arguments.getString("variantOverride");
        if (override != null && !override.isEmpty()) LocalLlmNative.setVariantOverride(override);
    }

    @Test
    public void selectBackend() throws Exception {
        Bundle arguments = InstrumentationRegistry.getArguments();
        boolean expectFailure = "true".equals(arguments.getString("expectFailure"));
        applyOverride(arguments);
        String report = null;
        String failure = null;
        try {
            report = LocalLlmNative.initBackends();
        } catch (IllegalStateException error) {
            failure = error.getMessage();
        }
        JSONObject json = new JSONObject(report != null ? report : LocalLlmNative.backendReport());
        publish("variantReport", json.toString());
        if (expectFailure) {
            assertNotNull("Un échec propre était attendu.", failure);
            assertTrue(failure, failure.startsWith("backend-unavailable"));
            assertTrue(json.isNull("selected"));
            return;
        }
        assertEquals("Aucune erreur attendue : " + failure, null, failure);
        assertFalse("Une variante doit être sélectionnée.", json.isNull("selected"));
        String forced = json.isNull("forced") ? null : json.getString("forced");
        if (forced != null) {
            // Une variante forcée que le CPU ne gère pas doit être refusée sans crash, puis remplacée.
            JSONArray candidates = json.getJSONArray("candidates");
            for (int i = 0; i < candidates.length(); i++) {
                JSONObject candidate = candidates.getJSONObject(i);
                if (forced.equals(candidate.getString("name")) && !json.getBoolean("forcedHonored")) {
                    assertFalse("Variante refusée mais sélectionnée.",
                        forced.equals(json.getString("selected")));
                }
            }
        }
    }

    /** Charge un modèle avec la variante demandée et vérifie une sortie JSON valide (repli fonctionnel). */
    @Test
    public void generateWithVariant() throws Exception {
        Bundle arguments = InstrumentationRegistry.getArguments();
        String modelPath = arguments.getString("modelPath");
        String promptBase64 = arguments.getString("promptBase64");
        String grammarBase64 = arguments.getString("grammarBase64");
        Assume.assumeTrue("modelPath, promptBase64 et grammarBase64 sont requis.",
            modelPath != null && promptBase64 != null && grammarBase64 != null);
        applyOverride(arguments);
        String prompt = new String(Base64.decode(promptBase64, Base64.NO_WRAP), StandardCharsets.UTF_8);
        String grammar = new String(Base64.decode(grammarBase64, Base64.NO_WRAP), StandardCharsets.UTF_8);
        LocalLlmNative.resetCancel();
        try {
            assertTrue("Chargement du modèle impossible.", LocalLlmNative.load(modelPath, 4096, 4));
            byte[] output = LocalLlmNative.generate(prompt, grammar, 192, 0.0f, 0.9f, 42);
            JSONObject answer = new JSONObject(new String(output, StandardCharsets.UTF_8));
            assertTrue("La sortie doit contenir un statut.", answer.has("status"));
            long[] metrics = LocalLlmNative.lastGenerationMetrics();
            JSONObject summary = new JSONObject(LocalLlmNative.backendReport());
            summary.put("promptTokens", metrics[0]);
            summary.put("generatedTokens", metrics[1]);
            summary.put("prefillMs", metrics[2]);
            summary.put("decodeMs", metrics[4]);
            summary.put("status", answer.getString("status"));
            publish("generateReport", summary.toString());
        } catch (IllegalStateException error) {
            fail("Échec de chargement ou de génération : " + error.getMessage());
        } finally {
            LocalLlmNative.release();
            LocalLlmNative.resetCancel();
        }
    }
}
