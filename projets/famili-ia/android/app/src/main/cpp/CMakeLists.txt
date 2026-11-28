cmake_minimum_required(VERSION 3.22.1)
project(familiia_local_llm LANGUAGES C CXX)

# Le code de llama.cpp est téléchargé par la tâche Gradle fetchLlamaCpp (commit épinglé, SHA-256 vérifié).
if(NOT DEFINED LLAMA_SOURCE_DIR OR NOT EXISTS "${LLAMA_SOURCE_DIR}/CMakeLists.txt")
  message(FATAL_ERROR "LLAMA_SOURCE_DIR est absent : lancez la tâche Gradle fetchLlamaCpp.")
endif()

# Même en variante debug, l'inférence doit être optimisée pour rester utilisable.
set(CMAKE_BUILD_TYPE "Release" CACHE STRING "" FORCE)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)

add_subdirectory("${LLAMA_SOURCE_DIR}" llama.cpp)

add_library(familiia_local_llm SHARED local_llm_jni.cpp)
# llama_decode et llama_batch_get_one sont dépréciés mais figés par le commit épinglé.
target_compile_options(familiia_local_llm PRIVATE -Wno-deprecated-declarations)
target_link_libraries(familiia_local_llm PRIVATE llama android log)
