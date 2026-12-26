#pragma once

#include <Luau/Location.h>

#include <string>
#include <string_view>
#include <vector>

#include "luauflow/flow.hpp"

namespace luauflow {

class Text {
public:
    explicit Text(std::string_view text);

    [[nodiscard]] std::size_t at(Luau::Position place) const;
    [[nodiscard]] std::size_t lineStart(unsigned line) const;
    [[nodiscard]] std::string slice(std::size_t begin, std::size_t end) const;
    [[nodiscard]] std::string slice(const Luau::Location& place) const;
    [[nodiscard]] std::string line(unsigned line) const;
    [[nodiscard]] std::string indent(unsigned line) const;
    [[nodiscard]] std::size_t unit(std::size_t byte) const { return units_[byte]; }
    [[nodiscard]] Span span(std::size_t begin, std::size_t end) const;
    [[nodiscard]] Span span(const Luau::Location& place) const;
    [[nodiscard]] bool startsLine(const Luau::Location& place) const;
    [[nodiscard]] bool endsLine(const Luau::Location& place) const;
    [[nodiscard]] std::size_t size() const { return text_.size(); }
    [[nodiscard]] unsigned lineCount() const { return static_cast<unsigned>(lines_.size()); }

private:
    std::string_view text_;
    std::vector<std::size_t> lines_{0};
    std::vector<std::size_t> units_;
};

}  // namespace luauflow
