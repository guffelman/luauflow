#pragma once

#include <cstddef>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace luauflow {

struct Span {
    std::size_t begin = 0;
    std::size_t end = 0;
};

struct Room {
    std::size_t at = 0;
    std::string before;
    std::string after;
};

struct Node;

struct Block {
    std::string role;
    std::vector<Node> steps;
    Span inside;
    std::size_t begin = 0;
    std::optional<std::size_t> end;
    std::string indent;
};

struct Node {
    std::string role;
    std::string kind;
    std::string name;
    std::optional<Span> nameSpan;
    std::string note;
    Span code;
    Span lines;
    bool fixed = false;
    std::optional<Room> room;
    std::vector<Node> parts;
    std::vector<Block> blocks;
};

struct Script {
    Block body;
    std::string problem;
};

[[nodiscard]] Script read(std::string_view text);
[[nodiscard]] std::optional<std::string> watched(std::string_view text, std::string_view setup);
[[nodiscard]] std::string toJson(const Script& script);

}  // namespace luauflow
