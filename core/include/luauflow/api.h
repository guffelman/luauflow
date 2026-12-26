#pragma once

#include <stddef.h>

#if defined(_WIN32) && defined(LUAUFLOW_BUILDS_CORE)
#define LUAUFLOW_API __declspec(dllexport)
#elif defined(_WIN32)
#define LUAUFLOW_API __declspec(dllimport)
#else
#define LUAUFLOW_API __attribute__((visibility("default")))
#endif

#ifdef __cplusplus
extern "C" {
#endif

LUAUFLOW_API int luauflow_version(void);
LUAUFLOW_API const char* luauflow_read(const char* text, size_t size);
LUAUFLOW_API const char* luauflow_watch(const char* text, size_t size, const char* setup);
LUAUFLOW_API void luauflow_free(const char* answer);

#ifdef __cplusplus
}
#endif
