#include <jni.h>
#include <android/log.h>

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <exception>
#include <mutex>
#include <string>
#include <vector>

#include "llama.h"

namespace {

constexpr const char * kTag = "FamiliIALlm";
constexpr int kBatchSize = 128;
using Clock = std::chrono::steady_clock;

std::mutex g_mutex;  // un seul chargement ou une seule génération à la fois
llama_model * g_model = nullptr;
llama_context * g_context = nullptr;
bool g_backend_ready = false;
std::atomic<bool> g_cancel{false};
std::array<jlong, 5> g_last_metrics{0, 0, 0, -1, 0};

void log_callback(ggml_log_level level, const char * text, void *) {
    if (level == GGML_LOG_LEVEL_ERROR) __android_log_print(ANDROID_LOG_ERROR, kTag, "%s", text);
}

bool abort_callback(void *) { return g_cancel.load(); }

void throw_java(JNIEnv * env, const char * class_name, const char * message) {
    jclass type = env->FindClass(class_name);
    if (type != nullptr) env->ThrowNew(type, message);
}

std::string to_string(JNIEnv * env, jstring value) {
    if (value == nullptr) return {};
    const char * chars = env->GetStringUTFChars(value, nullptr);
    std::string result(chars ? chars : "");
    if (chars) env->ReleaseStringUTFChars(value, chars);
    return result;
}

void release_locked() {
    if (g_context != nullptr) llama_free(g_context);
    if (g_model != nullptr) llama_model_free(g_model);
    g_context = nullptr;
    g_model = nullptr;
}

void throw_cancelled(JNIEnv * env) {
    throw_java(env, "java/util/concurrent/CancellationException", "Génération annulée.");
}

}  // namespace

extern "C" JNIEXPORT jboolean JNICALL
Java_fr_familiia_app_LocalLlmNative_load(JNIEnv * env, jclass, jstring model_path, jint context_size, jint threads) {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (g_model != nullptr) return JNI_TRUE;
    if (g_cancel.load()) {
        throw_cancelled(env);
        return JNI_FALSE;
    }
    try {
        if (!g_backend_ready) {
            llama_backend_init();
            llama_log_set(log_callback, nullptr);
            g_backend_ready = true;
        }
        const std::string path = to_string(env, model_path);
        llama_model_params model_params = llama_model_default_params();
        model_params.n_gpu_layers = 0;
        g_model = llama_model_load_from_file(path.c_str(), model_params);
        if (g_model == nullptr) {
            if (g_cancel.load()) {
                throw_cancelled(env);
            } else {
                throw_java(env, "java/lang/IllegalStateException", "Le fichier du modèle est illisible.");
            }
            return JNI_FALSE;
        }
        if (g_cancel.load()) {
            release_locked();
            throw_cancelled(env);
            return JNI_FALSE;
        }
        llama_context_params context_params = llama_context_default_params();
        context_params.n_ctx = static_cast<uint32_t>(context_size);
        context_params.n_batch = kBatchSize;
        context_params.n_ubatch = kBatchSize;
        context_params.n_threads = threads;
        context_params.n_threads_batch = threads;
        context_params.no_perf = true;
        context_params.abort_callback = abort_callback;
        context_params.abort_callback_data = nullptr;
        g_context = llama_init_from_model(g_model, context_params);
        if (g_context == nullptr) {
            release_locked();
            if (g_cancel.load()) {
                throw_cancelled(env);
            } else {
                throw_java(env, "java/lang/IllegalStateException", "Mémoire insuffisante pour initialiser le modèle.");
            }
            return JNI_FALSE;
        }
        if (g_cancel.load()) {
            release_locked();
            throw_cancelled(env);
            return JNI_FALSE;
        }
        return JNI_TRUE;
    } catch (const std::exception & error) {
        release_locked();
        if (g_cancel.load()) {
            throw_cancelled(env);
        } else {
            throw_java(env, "java/lang/IllegalStateException", error.what());
        }
        return JNI_FALSE;
    }
}

extern "C" JNIEXPORT jbyteArray JNICALL
Java_fr_familiia_app_LocalLlmNative_generate(JNIEnv * env, jclass, jstring prompt_text, jstring grammar_text,
                                             jint max_tokens, jfloat temperature, jfloat top_p, jint seed) {
    std::lock_guard<std::mutex> lock(g_mutex);
    g_last_metrics = {0, 0, 0, -1, 0};
    if (g_model == nullptr || g_context == nullptr) {
        throw_java(env, "java/lang/IllegalStateException", "Le modèle n'est pas chargé.");
        return nullptr;
    }
    if (g_cancel.load()) {
        throw_cancelled(env);
        return nullptr;
    }
    llama_sampler * chain = nullptr;
    try {
        const auto generation_started = Clock::now();
        const std::string prompt = to_string(env, prompt_text);
        const std::string grammar = to_string(env, grammar_text);
        const llama_vocab * vocab = llama_model_get_vocab(g_model);

        // Les jetons spéciaux du gabarit ChatML (<|im_start|>…) doivent être reconnus.
        const int needed = -llama_tokenize(vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()), nullptr, 0, false, true);
        if (needed <= 0) {
            throw_java(env, "java/lang/IllegalArgumentException", "La consigne ne peut pas être découpée en jetons.");
            return nullptr;
        }
        std::vector<llama_token> tokens(static_cast<size_t>(needed));
        if (llama_tokenize(vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()), tokens.data(),
                           static_cast<int32_t>(tokens.size()), false, true) < 0) {
            throw_java(env, "java/lang/IllegalArgumentException", "La consigne ne peut pas être découpée en jetons.");
            return nullptr;
        }
        if (static_cast<int64_t>(tokens.size()) + max_tokens > static_cast<int64_t>(llama_n_ctx(g_context))) {
            throw_java(env, "java/lang/IllegalArgumentException", "Le contexte dépasse la capacité du modèle mobile.");
            return nullptr;
        }
        g_last_metrics[0] = static_cast<jlong>(tokens.size());

        llama_memory_clear(llama_get_memory(g_context), true);
        const auto prefill_started = Clock::now();
        for (size_t offset = 0; offset < tokens.size(); offset += kBatchSize) {
            if (g_cancel.load()) {
                throw_cancelled(env);
                return nullptr;
            }
            const int32_t count = static_cast<int32_t>(std::min<size_t>(kBatchSize, tokens.size() - offset));
            if (llama_decode(g_context, llama_batch_get_one(tokens.data() + offset, count)) != 0) {
                if (g_cancel.load()) {
                    throw_cancelled(env);
                } else {
                    throw_java(env, "java/lang/IllegalStateException", "Le modèle n'a pas pu lire la consigne.");
                }
                return nullptr;
            }
        }
        g_last_metrics[2] = std::chrono::duration_cast<std::chrono::milliseconds>(
            Clock::now() - prefill_started).count();

        chain = llama_sampler_chain_init(llama_sampler_chain_default_params());
        if (!grammar.empty()) {
            llama_sampler * constraint = llama_sampler_init_grammar(vocab, grammar.c_str(), "root");
            if (constraint == nullptr) {
                llama_sampler_free(chain);
                throw_java(env, "java/lang/IllegalArgumentException", "La grammaire de sortie est invalide.");
                return nullptr;
            }
            llama_sampler_chain_add(chain, constraint);
        }
        if (temperature > 0.0f) {
            llama_sampler_chain_add(chain, llama_sampler_init_top_p(top_p, 1));
            llama_sampler_chain_add(chain, llama_sampler_init_temp(temperature));
            llama_sampler_chain_add(chain, llama_sampler_init_dist(static_cast<uint32_t>(seed)));
        } else {
            llama_sampler_chain_add(chain, llama_sampler_init_greedy());
        }

        std::string output;
        for (int generated = 0; generated < max_tokens; ++generated) {
            if (g_cancel.load()) {
                llama_sampler_free(chain);
                throw_cancelled(env);
                return nullptr;
            }
            llama_token token = llama_sampler_sample(chain, g_context, -1);
            if (llama_vocab_is_eog(vocab, token)) break;
            if (g_last_metrics[1] == 0) {
                g_last_metrics[3] = std::chrono::duration_cast<std::chrono::milliseconds>(
                    Clock::now() - generation_started).count();
            }
            char piece[256];
            const int length = llama_token_to_piece(vocab, token, piece, sizeof(piece), 0, false);
            if (length < 0) {
                llama_sampler_free(chain);
                throw_java(env, "java/lang/IllegalStateException", "Un jeton généré est illisible.");
                return nullptr;
            }
            output.append(piece, static_cast<size_t>(length));
            ++g_last_metrics[1];
            if (llama_decode(g_context, llama_batch_get_one(&token, 1)) != 0) {
                llama_sampler_free(chain);
                if (g_cancel.load()) {
                    throw_cancelled(env);
                } else {
                    throw_java(env, "java/lang/IllegalStateException", "Le modèle s'est interrompu pendant la génération.");
                }
                return nullptr;
            }
        }
        g_last_metrics[4] = std::chrono::duration_cast<std::chrono::milliseconds>(
            Clock::now() - prefill_started).count() - g_last_metrics[2];
        llama_sampler_free(chain);
        chain = nullptr;

        jbyteArray bytes = env->NewByteArray(static_cast<jsize>(output.size()));
        if (bytes != nullptr) {
            env->SetByteArrayRegion(bytes, 0, static_cast<jsize>(output.size()),
                                    reinterpret_cast<const jbyte *>(output.data()));
        }
        return bytes;
    } catch (const std::exception & error) {
        if (chain != nullptr) llama_sampler_free(chain);
        if (g_cancel.load()) {
            throw_cancelled(env);
        } else {
            throw_java(env, "java/lang/IllegalStateException", error.what());
        }
        return nullptr;
    }
}

extern "C" JNIEXPORT jlongArray JNICALL
Java_fr_familiia_app_LocalLlmNative_lastGenerationMetrics(JNIEnv * env, jclass) {
    std::lock_guard<std::mutex> lock(g_mutex);
    jlongArray metrics = env->NewLongArray(static_cast<jsize>(g_last_metrics.size()));
    if (metrics != nullptr) {
        env->SetLongArrayRegion(metrics, 0, static_cast<jsize>(g_last_metrics.size()), g_last_metrics.data());
    }
    return metrics;
}

extern "C" JNIEXPORT void JNICALL
Java_fr_familiia_app_LocalLlmNative_resetCancel(JNIEnv *, jclass) { g_cancel.store(false); }

// Extensions CPU réellement compilées dans cette build (NEON, DOTPROD, AVX2…) : sert à documenter la build testée.
extern "C" JNIEXPORT jstring JNICALL
Java_fr_familiia_app_LocalLlmNative_systemInfo(JNIEnv * env, jclass) {
    return env->NewStringUTF(llama_print_system_info());
}

extern "C" JNIEXPORT void JNICALL
Java_fr_familiia_app_LocalLlmNative_cancel(JNIEnv *, jclass) { g_cancel.store(true); }

extern "C" JNIEXPORT void JNICALL
Java_fr_familiia_app_LocalLlmNative_release(JNIEnv *, jclass) {
    g_cancel.store(true);
    std::lock_guard<std::mutex> lock(g_mutex);
    release_locked();
}
