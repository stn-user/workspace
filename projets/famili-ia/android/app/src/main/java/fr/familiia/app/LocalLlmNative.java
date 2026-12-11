package fr.familiia.app;

/** Pont JNI vers llama.cpp : toute l'inférence reste sur l'appareil. */
final class LocalLlmNative {
    static {
        System.loadLibrary("familiia_local_llm");
    }

    private LocalLlmNative() {}

    static native void resetCancel();

    static native boolean load(String modelPath, int contextSize, int threads);

    static native byte[] generate(String prompt, String grammar, int maxTokens, float temperature, float topP, int seed);

    static native long[] lastGenerationMetrics();

    static native String systemInfo();

    static native void cancel();

    static native void release();
}
