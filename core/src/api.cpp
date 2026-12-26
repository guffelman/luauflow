#include "luauflow/api.h"

#include <algorithm>
#include <memory>
#include <string>

#include "luauflow/flow.hpp"

namespace {

const char* given(const std::string& answer) {
    auto out = std::make_unique<char[]>(answer.size() + 1);
    std::ranges::copy(answer, out.get());
    return out.release();
}

}  // namespace

int luauflow_version(void) { return 2; }

const char* luauflow_read(const char* text, size_t size) {
    return given(luauflow::toJson(luauflow::read({text, size})));
}

const char* luauflow_watch(const char* text, size_t size, const char* setup) {
    const auto answer = luauflow::watched({text, size}, setup);
    return answer ? given(*answer) : nullptr;
}

void luauflow_free(const char* answer) { std::default_delete<const char[]>()(answer); }
