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

#ifdef FAMILIIA_DYNAMIC_BACKENDS
#include <dlfcn.h>
#include <sys/auxv.h>
#include "familiia_cpu_variants.h"
#if defined(__aarch64__)
#include <asm/hwcap.h>
#endif
#ifndef AT_HWCAP2
#define AT_HWCAP2 26
#endif
#ifndef HWCAP_ASIMDHP
#define HWCAP_ASIMDHP (1 << 10)
#endif
#ifndef HWCAP_ASIMDDP
#define HWCAP_ASIMDDP (1 << 20)
#endif
#ifndef HWCAP_SVE
#define HWCAP_SVE (1 << 22)
#endif
#ifndef HWCAP2_SVE2
#define HWCAP2_SVE2 (1 << 1)
#endif
#ifndef HWCAP2_I8MM
#define HWCAP2_I8MM (1 << 13)
#endif
#ifndef HWCAP2_SME
#define HWCAP2_SME (1 << 23)
#endif
#endif  // FAMILIIA_DYNAMIC_BACKENDS

namespace {

constexpr const char * kTag = "FamiliIALlm";
constexpr int kBatchSize = 128;
using Clock = std::chrono::steady_clock;

std::mutex g_mutex;  // un seul chargement ou une seule génération à la fois
llama_model * g_model = nullptr;
llama_context * g_context = nullptr;
bool g_backend_ready = false;     // llama_backend_init effectué
bool g_cpu_backend_loaded = false; // un backend CPU est enregistré (variante dynamique ou statique)
std::atomic<bool> g_cancel{false};
std::array<jlong, 5> g_last_metrics{0, 0, 0, -1, 0};
std::string g_variant_override;    // débogage : « nom », « -nom », « -* », « probe-all » séparés par des virgules
std::string g_backend_report = "{\"mode\":\"uninitialized\"}";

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

std::string json_escape(const std::string & value) {
    std::string out;
    for (const char c : value) {
        if (c == '"' || c == '\\') { out += '\\'; out += c; }
        else if (static_cast<unsigned char>(c) < 0x20) out += ' ';
        else out += c;
    }
    return out;
}

#ifdef FAMILIIA_DYNAMIC_BACKENDS

struct HardwareFeatures {
    bool dotprod = false, fp16 = false, i8mm = false, sve = false, sve2 = false, sme = false;
};

HardwareFeatures detect_hardware() {
    HardwareFeatures features;
    const unsigned long hwcap = getauxval(AT_HWCAP);
    const unsigned long hwcap2 = getauxval(AT_HWCAP2);
    features.dotprod = (hwcap & HWCAP_ASIMDDP) != 0;
    features.fp16 = (hwcap & HWCAP_ASIMDHP) != 0;
    features.sve = (hwcap & HWCAP_SVE) != 0;
    features.sve2 = (hwcap2 & HWCAP2_SVE2) != 0;
    features.i8mm = (hwcap2 & HWCAP2_I8MM) != 0;
    features.sme = (hwcap2 & HWCAP2_SME) != 0;
    return features;
}

// Extensions requises par chaque variante (miroir de la définition ggml) : une variante dont une extension manque
// n'est jamais chargée, donc aucun code compilé pour cette extension n'est exécuté sur un CPU qui ne l'a pas.
struct VariantInfo {
    const char * name;
    const char * label;
    bool dotprod, fp16, i8mm, sve, sve2, sme;
};

constexpr VariantInfo kVariantInfo[] = {
    {"android_armv8.0_1", "armv8.0-neon (repli)", false, false, false, false, false, false},
    {"android_armv8.2_1", "armv8.2-dotprod", true, false, false, false, false, false},
    {"android_armv8.2_2", "armv8.2-dotprod-fp16", true, true, false, false, false, false},
    {"android_armv8.6_1", "armv8.6-i8mm", true, true, true, false, false, false},
    {"android_armv9.0_1", "armv9.0-sve2", true, true, true, false, true, false},
    {"android_armv9.2_1", "armv9.2-sme", true, true, true, true, false, true},
    {"android_armv9.2_2", "armv9.2-sme-sve2", true, true, true, true, true, true},
};

const VariantInfo * find_variant_info(const std::string & name) {
    for (const VariantInfo & info : kVariantInfo) {
        if (name == info.name) return &info;
    }
    return nullptr;
}

bool hardware_supports(const HardwareFeatures & hw, const VariantInfo & need) {
    return (!need.dotprod || hw.dotprod) && (!need.fp16 || hw.fp16) && (!need.i8mm || hw.i8mm) &&
           (!need.sve || hw.sve) && (!need.sve2 || hw.sve2) && (!need.sme || hw.sme);
}

struct Candidate {
    std::string name;
    std::string label;
    int score = 0;
    std::string status;
};

std::vector<std::string> split_override(const std::string & text) {
    std::vector<std::string> tokens;
    std::string current;
    for (const char c : text) {
        if (c == ',' || c == ' ') {
            if (!current.empty()) tokens.push_back(current);
            current.clear();
        } else {
            current += c;
        }
    }
    if (!current.empty()) tokens.push_back(current);
    return tokens;
}

// Choisit la meilleure variante CPU compatible : filtre matériel, puis score ggml, puis chargement avec repli
// sur la suivante. Remplit toujours g_backend_report, y compris en cas d'échec.
bool select_cpu_variant_locked(std::string & error) {
    const auto started = Clock::now();
    const HardwareFeatures hw = detect_hardware();

    std::string forced;
    bool exclude_all = false;
    bool probe_all = false;
    std::vector<std::string> excluded;
    for (const std::string & token : split_override(g_variant_override)) {
        if (token == "probe-all") probe_all = true;
        else if (token == "-*") exclude_all = true;
        else if (token[0] == '-') excluded.push_back(token.substr(1));
        else forced = token;
    }

    std::vector<Candidate> candidates;
    for (const char * raw_name : kFamiliiaCpuVariants) {
        Candidate candidate;
        candidate.name = raw_name;
        const VariantInfo * info = find_variant_info(candidate.name);
        candidate.label = info ? info->label : candidate.name;
        const bool is_excluded = exclude_all ||
            std::find(excluded.begin(), excluded.end(), candidate.name) != excluded.end();
        if (is_excluded) {
            candidate.status = "excluded";
        } else if (info != nullptr && !probe_all && !hardware_supports(hw, *info)) {
            candidate.status = "skipped-hwcap";
        } else {
            const std::string library = "libggml-cpu-" + candidate.name + ".so";
            void * handle = dlopen(library.c_str(), RTLD_NOW | RTLD_LOCAL);
            if (handle == nullptr) {
                candidate.status = "dlopen-failed";
                __android_log_print(ANDROID_LOG_WARN, kTag, "dlopen(%s) : %s", library.c_str(), dlerror());
            } else {
                auto score_fn = reinterpret_cast<int (*)()>(dlsym(handle, "ggml_backend_score"));
                candidate.score = score_fn != nullptr ? score_fn() : 0;
                candidate.status = candidate.score > 0 ? "eligible" : "rejected-score0";
                dlclose(handle);
            }
        }
        candidates.push_back(candidate);
    }

    // Ordre d'essai : la variante forcée (débogage) d'abord, puis les scores décroissants.
    std::vector<size_t> order;
    for (size_t i = 0; i < candidates.size(); ++i) {
        if (candidates[i].status == "eligible") order.push_back(i);
    }
    std::stable_sort(order.begin(), order.end(), [&](size_t a, size_t b) {
        const bool a_forced = candidates[a].name == forced;
        const bool b_forced = candidates[b].name == forced;
        if (a_forced != b_forced) return a_forced;
        return candidates[a].score > candidates[b].score;
    });

    int selected = -1;
    for (const size_t index : order) {
        const std::string library = "libggml-cpu-" + candidates[index].name + ".so";
        ggml_backend_reg_t reg = ggml_backend_load(library.c_str());
        if (reg != nullptr && ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU) != nullptr) {
            candidates[index].status = "selected";
            selected = static_cast<int>(index);
            break;
        }
        candidates[index].status = "load-failed";
        if (reg != nullptr) ggml_backend_unload(reg);
    }
    for (const size_t index : order) {
        if (candidates[index].status == "eligible") candidates[index].status = "not-selected";
    }

    const long load_ms = static_cast<long>(
        std::chrono::duration_cast<std::chrono::milliseconds>(Clock::now() - started).count());
    const bool forced_honored = !forced.empty() && selected >= 0 && candidates[selected].name == forced;

    std::string json = "{\"mode\":\"dynamic\",\"selected\":";
    json += selected >= 0 ? "\"" + candidates[selected].name + "\"" : "null";
    json += ",\"label\":";
    json += selected >= 0 ? "\"" + json_escape(candidates[selected].label) + "\"" : "null";
    json += ",\"score\":" + (selected >= 0 ? std::to_string(candidates[selected].score) : std::string("null"));
    json += ",\"forced\":" + (forced.empty() ? std::string("null") : "\"" + json_escape(forced) + "\"");
    json += std::string(",\"forcedHonored\":") + (forced_honored ? "true" : "false");
    json += std::string(",\"probeAll\":") + (probe_all ? "true" : "false");
    json += ",\"loadMs\":" + std::to_string(load_ms);
    json += std::string(",\"hwcaps\":{\"dotprod\":") + (hw.dotprod ? "true" : "false") +
            ",\"fp16\":" + (hw.fp16 ? "true" : "false") + ",\"i8mm\":" + (hw.i8mm ? "true" : "false") +
            ",\"sve\":" + (hw.sve ? "true" : "false") + ",\"sve2\":" + (hw.sve2 ? "true" : "false") +
            ",\"sme\":" + (hw.sme ? "true" : "false") + "},\"candidates\":[";
    for (size_t i = 0; i < candidates.size(); ++i) {
        if (i > 0) json += ",";
        json += "{\"name\":\"" + candidates[i].name + "\",\"label\":\"" + json_escape(candidates[i].label) +
                "\",\"score\":" + std::to_string(candidates[i].score) + ",\"status\":\"" + candidates[i].status + "\"}";
    }
    json += "]}";
    g_backend_report = json;

    if (selected < 0) {
        error = "backend-unavailable : aucune variante CPU compatible n'a pu être chargée.";
        __android_log_print(ANDROID_LOG_ERROR, kTag, "%s", error.c_str());
        return false;
    }
    __android_log_print(ANDROID_LOG_INFO, kTag, "variante CPU=%s (%s) score=%d forcee=%s chargement=%ldms",
                        candidates[selected].name.c_str(), candidates[selected].label.c_str(),
                        candidates[selected].score, forced_honored ? "oui" : "non", load_ms);
    return true;
}

#endif  // FAMILIIA_DYNAMIC_BACKENDS

// Initialise llama et le backend CPU. Rappelable après un échec (la sélection est retentée).
bool init_backends_locked(std::string & error) {
    if (!g_backend_ready) {
        llama_backend_init();
        llama_log_set(log_callback, nullptr);
        g_backend_ready = true;
    }
    if (g_cpu_backend_loaded) return true;
#ifdef FAMILIIA_DYNAMIC_BACKENDS
    if (!select_cpu_variant_locked(error)) return false;
#else
    g_backend_report = "{\"mode\":\"static\",\"selected\":\"static-baseline\",\"label\":\"statique (NEON de base)\"}";
#endif
    g_cpu_backend_loaded = true;
    return true;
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
        std::string backend_error;
        if (!init_backends_locked(backend_error)) {
            throw_java(env, "java/lang/IllegalStateException", backend_error.c_str());
            return JNI_FALSE;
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

// Débogage uniquement (l'appelant Java vérifie que l'application est débogable) : « nom » force une variante,
// « -nom » l'exclut, « -* » les exclut toutes, « probe-all » charge aussi les variantes que le CPU ne gère pas.
// Doit être appelé avant la première initialisation du backend.
extern "C" JNIEXPORT void JNICALL
Java_fr_familiia_app_LocalLlmNative_setVariantOverride(JNIEnv * env, jclass, jstring value) {
    std::lock_guard<std::mutex> lock(g_mutex);
    g_variant_override = to_string(env, value);
}

// Initialise le backend CPU (sélection de variante) sans charger de modèle ; renvoie le rapport JSON.
extern "C" JNIEXPORT jstring JNICALL
Java_fr_familiia_app_LocalLlmNative_initBackends(JNIEnv * env, jclass) {
    std::lock_guard<std::mutex> lock(g_mutex);
    std::string error;
    if (!init_backends_locked(error)) {
        throw_java(env, "java/lang/IllegalStateException", error.c_str());
        return nullptr;
    }
    return env->NewStringUTF(g_backend_report.c_str());
}

// Dernier rapport de sélection (y compris après un échec), sans rien initialiser.
extern "C" JNIEXPORT jstring JNICALL
Java_fr_familiia_app_LocalLlmNative_backendReport(JNIEnv * env, jclass) {
    std::lock_guard<std::mutex> lock(g_mutex);
    return env->NewStringUTF(g_backend_report.c_str());
}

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
