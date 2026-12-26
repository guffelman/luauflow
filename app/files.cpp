#include "files.hpp"

#include <algorithm>
#include <fstream>
#include <iterator>
#include <stdexcept>
#include <system_error>

namespace luauflow {

namespace fs = std::filesystem;

namespace {

bool hasBrokenLink(const fs::path& target) {
    fs::path place;
    return std::ranges::any_of(target, [&place](const fs::path& part) {
        place /= part;
        return fs::is_symlink(fs::symlink_status(place));
    });
}

}  // namespace

fs::path resolved(const fs::path& file) {
    std::error_code problem;
    const fs::path place = fs::weakly_canonical(fs::absolute(file), problem);
    return problem ? fs::path() : fs::weakly_canonical(place, problem);
}

std::string readText(const fs::path& file) {
    std::ifstream in(file, std::ios::binary);
    if (!in) {
        throw std::runtime_error("cannot read " + file.string());
    }
    return {std::istreambuf_iterator<char>(in), {}};
}

bool writeText(const fs::path& file, const std::string& text) {
    const fs::path target = resolved(file);
    if (hasBrokenLink(target)) {
        return false;
    }
    std::error_code problem;
    fs::create_directories(target.parent_path(), problem);
    std::ofstream out(target, std::ios::binary);
    out << text;
    out.close();
    return static_cast<bool>(out);
}

bool isInside(const fs::path& file, const fs::path& folder) {
    const fs::path place = resolved(file).lexically_relative(resolved(folder));
    return !place.empty() && *place.begin() != "..";
}

}  // namespace luauflow
