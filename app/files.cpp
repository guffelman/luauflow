#include "files.hpp"

#include <fstream>
#include <iterator>
#include <stdexcept>
#include <system_error>

namespace luauflow {

namespace fs = std::filesystem;

std::string readText(const fs::path& file) {
    std::ifstream in(file, std::ios::binary);
    if (!in) {
        throw std::runtime_error("cannot read " + file.string());
    }
    return {std::istreambuf_iterator<char>(in), {}};
}

bool writeText(const fs::path& file, const std::string& text) {
    std::error_code problem;
    fs::create_directories(file.parent_path(), problem);
    std::ofstream out(file, std::ios::binary);
    out << text;
    out.close();
    return static_cast<bool>(out);
}

bool isInside(const fs::path& file, const fs::path& folder) {
    const fs::path place =
        fs::weakly_canonical(file).lexically_relative(fs::weakly_canonical(folder));
    return !place.empty() && *place.begin() != "..";
}

}  // namespace luauflow
