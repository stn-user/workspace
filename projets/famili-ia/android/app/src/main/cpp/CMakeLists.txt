cmake_minimum_required(VERSION 3.22.1)
project(familiia_local_llm LANGUAGES C CXX)

# Le code de llama.cpp est téléchargé par la tâche Gradle fetchLlamaCpp (commit épinglé, SHA-256 vérifié).
if(NOT DEFINED LLAMA_SOURCE_DIR OR NOT EXISTS "${LLAMA_SOURCE_DIR}/CMakeLists.txt")
  message(FATAL_ERROR "LLAMA_SOURCE_DIR est absent : lancez la tâche Gradle fetchLlamaCpp.")
endif()

# Variantes CPU dynamiques (Phase 7bis) : arm64-v8a uniquement, derrière un drapeau désactivé par défaut.
# Le moteur choisit à l'exécution la variante la mieux adaptée au CPU ; x86_64 et le build standard restent statiques.
option(FAMILIIA_CPU_VARIANTS "Compiler les variantes CPU ggml en bibliothèques dynamiques (arm64-v8a)" OFF)
set(FAMILIIA_DYNAMIC_BACKENDS OFF)
if(FAMILIIA_CPU_VARIANTS AND ANDROID_ABI STREQUAL "arm64-v8a")
  set(FAMILIIA_DYNAMIC_BACKENDS ON)
endif()

# Même en variante debug, l'inférence doit être optimisée pour rester utilisable.
set(CMAKE_BUILD_TYPE "Release" CACHE STRING "" FORCE)
if(FAMILIIA_DYNAMIC_BACKENDS)
  set(BUILD_SHARED_LIBS ON CACHE BOOL "" FORCE)
  set(GGML_BACKEND_DL ON CACHE BOOL "" FORCE)
  # Exclusif avec GGML_CPU_ARM_ARCH : ne jamais définir -march global (SIGILL sur les CPU plus anciens).
  set(GGML_CPU_ALL_VARIANTS ON CACHE BOOL "" FORCE)
else()
  set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
endif()
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)

# llama.cpp force ses sorties dans ${CMAKE_BINARY_DIR}/bin : on retient le dossier fourni par AGP pour les y ramener.
set(FAMILIIA_LIB_DIR "${CMAKE_LIBRARY_OUTPUT_DIRECTORY}")

add_subdirectory("${LLAMA_SOURCE_DIR}" llama.cpp)

add_library(familiia_local_llm SHARED local_llm_jni.cpp)

if(FAMILIIA_DYNAMIC_BACKENDS)
  # AGP n'empaquette que le dossier obj/<abi> : on y ramène les bibliothèques de llama.cpp et chaque variante CPU.
  get_property(_ggml_targets DIRECTORY "${LLAMA_SOURCE_DIR}/ggml/src" PROPERTY BUILDSYSTEM_TARGETS)
  set(_variant_names "")
  foreach(_target IN LISTS _ggml_targets)
    # Les cibles « -feats » sont des bibliothèques objet internes, pas des variantes chargeables.
    if(_target MATCHES "-feats$")
      continue()
    endif()
    if(_target MATCHES "^ggml-cpu-(.+)$")
      list(APPEND _variant_names "${CMAKE_MATCH_1}")
      set_target_properties(${_target} PROPERTIES LIBRARY_OUTPUT_DIRECTORY "${FAMILIIA_LIB_DIR}")
    endif()
  endforeach()
  foreach(_target llama ggml ggml-base)
    set_target_properties(${_target} PROPERTIES LIBRARY_OUTPUT_DIRECTORY "${FAMILIIA_LIB_DIR}")
  endforeach()
  if(NOT _variant_names)
    message(FATAL_ERROR "Aucune variante CPU ggml n'a été déclarée : GGML_CPU_ALL_VARIANTS est-il pris en charge ?")
  endif()

  # La liste des variantes est générée depuis les cibles : aucune liste codée en dur à maintenir.
  set(_header "${CMAKE_CURRENT_BINARY_DIR}/generated/familiia_cpu_variants.h")
  set(_content "// Genere par CMake : variantes CPU ggml compilees dans cette build.\n#pragma once\nstatic const char * const kFamiliiaCpuVariants[] = {\n")
  foreach(_name IN LISTS _variant_names)
    string(APPEND _content "    \"${_name}\",\n")
  endforeach()
  string(APPEND _content "};\n")
  file(WRITE "${_header}" "${_content}")
  message(STATUS "Variantes CPU ggml : ${_variant_names}")
  target_include_directories(familiia_local_llm PRIVATE "${CMAKE_CURRENT_BINARY_DIR}/generated")
  target_compile_definitions(familiia_local_llm PRIVATE FAMILIIA_DYNAMIC_BACKENDS=1)
endif()

# llama_decode et llama_batch_get_one sont dépréciés mais figés par le commit épinglé.
target_compile_options(familiia_local_llm PRIVATE -Wno-deprecated-declarations)
target_link_libraries(familiia_local_llm PRIVATE llama android log)
