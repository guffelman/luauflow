#pragma once

#include <filesystem>
#include <span>
#include <string>
#include <vector>

namespace luauflow {

struct Plugin {
    std::string id;
    std::string title;
    std::string about;
    int version = 0;
    std::string manifest;
    std::filesystem::path home;
    std::filesystem::path projects;
    std::string script;
};

struct FoundPlugins {
    std::vector<Plugin> plugins;
    std::vector<std::string> problems;
};

[[nodiscard]] FoundPlugins readPlugins(std::span<const std::filesystem::path> folders);

}  // namespace luauflow
