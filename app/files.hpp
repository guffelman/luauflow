#pragma once

#include <filesystem>
#include <string>

namespace luauflow {

[[nodiscard]] std::filesystem::path resolved(const std::filesystem::path& file);
[[nodiscard]] std::string readText(const std::filesystem::path& file);
[[nodiscard]] bool writeText(const std::filesystem::path& file, const std::string& text);
[[nodiscard]] bool isInside(const std::filesystem::path& file, const std::filesystem::path& folder);

}  // namespace luauflow
