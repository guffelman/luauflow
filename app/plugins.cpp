#include "plugins.hpp"

#include <algorithm>
#include <exception>
#include <nlohmann/json.hpp>

#include "files.hpp"

namespace luauflow {
namespace {

namespace fs = std::filesystem;

Plugin readPlugin(const fs::path& folder) {
    const auto about = nlohmann::json::parse(readText(folder / "plugin.json"));
    return {.id = about.at("id").get<std::string>(),
            .title = about.at("title").get<std::string>(),
            .about = about.value("about", ""),
            .version = about.at("version").get<int>(),
            .manifest = about.value("manifest", ""),
            .home = about.value("home", ""),
            .projects = about.value("projects", ""),
            .script = readText(folder / "plugin.js")};
}

std::vector<fs::path> pluginFolders(const fs::path& folder) {
    std::vector<fs::path> out;
    if (!fs::is_directory(folder)) {
        return out;
    }
    for (const fs::directory_entry& entry : fs::directory_iterator(folder)) {
        if (fs::exists(entry.path() / "plugin.json")) {
            out.push_back(entry.path());
        }
    }
    std::ranges::sort(out);
    return out;
}

}  // namespace

FoundPlugins readPlugins(std::span<const fs::path> folders) {
    FoundPlugins out;
    for (const fs::path& folder : folders) {
        for (const fs::path& place : pluginFolders(folder)) {
            try {
                Plugin plugin = readPlugin(place);
                if (std::ranges::find(out.plugins, plugin.id, &Plugin::id) == out.plugins.end()) {
                    out.plugins.push_back(std::move(plugin));
                }
            } catch (const std::exception& error) {
                out.problems.push_back(place.string() + ": " + error.what());
            }
        }
    }
    return out;
}

}  // namespace luauflow
