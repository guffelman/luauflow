#include "luauflow/api.h"

#include <algorithm>
#include <memory>
#include <string>

#include "luauflow/flow.hpp"

int luauflow_version(void) { return 1; }

const char* luauflow_read(const char* text, size_t size) {
    const std::string answer = luauflow::toJson(luauflow::read({text, size}));
    auto out = std::make_unique<char[]>(answer.size() + 1);
    std::ranges::copy(answer, out.get());
    return out.release();
}

void luauflow_free(const char* answer) { std::default_delete<const char[]>()(answer); }
