#include "text.hpp"

#include <algorithm>

namespace luauflow {
namespace {

constexpr std::string_view kBlank = " \t\r";
constexpr std::string_view kBlankOrEnd = " \t\r\n;";
constexpr unsigned kContinues = 0x80;
constexpr unsigned kTopBits = 0xC0;
constexpr unsigned kLongest = 0xF0;

}  // namespace

Text::Text(std::string_view text) : text_(text) {
    std::size_t units = 0;
    units_.reserve(text.size() + 1);
    for (std::size_t at = 0; at < text.size(); ++at) {
        units_.push_back(units);
        const auto byte = static_cast<unsigned char>(text[at]);
        if ((byte & kTopBits) != kContinues) {
            units += byte >= kLongest ? 2 : 1;
        }
        if (text[at] == '\n') {
            lines_.push_back(at + 1);
        }
    }
    units_.push_back(units);
}

std::size_t Text::at(Luau::Position place) const {
    return std::min<std::size_t>(lineStart(place.line) + place.column, text_.size());
}

std::size_t Text::lineStart(unsigned line) const {
    return line < lines_.size() ? lines_[line] : text_.size();
}

std::string Text::slice(std::size_t begin, std::size_t end) const {
    return std::string(text_.substr(begin, end - begin));
}

std::string Text::slice(const Luau::Location& place) const {
    return slice(at(place.begin), at(place.end));
}

std::string Text::line(unsigned line) const { return slice(lineStart(line), lineStart(line + 1)); }

std::string Text::indent(unsigned line) const {
    const std::string text = this->line(line);
    return text.substr(0, std::min(text.find_first_not_of(kBlank), text.size()));
}

Span Text::span(std::size_t begin, std::size_t end) const { return {units_[begin], units_[end]}; }

Span Text::span(const Luau::Location& place) const { return span(at(place.begin), at(place.end)); }

bool Text::startsLine(const Luau::Location& place) const {
    return slice(lineStart(place.begin.line), at(place.begin)).find_first_not_of(kBlank) ==
           std::string::npos;
}

bool Text::endsLine(const Luau::Location& place) const {
    const std::string after = slice(at(place.end), lineStart(place.end.line + 1));
    const std::size_t start = after.find_first_not_of(kBlankOrEnd);
    if (start == std::string::npos) {
        return true;
    }
    const std::string rest = after.substr(start);
    return rest.starts_with("--") && !rest.starts_with("--[");
}

}  // namespace luauflow
