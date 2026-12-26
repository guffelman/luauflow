#include <nlohmann/json.hpp>

#include "luauflow/flow.hpp"

namespace luauflow {
namespace {

using nlohmann::json;

json write(const Span& span) { return {span.begin, span.end}; }

json write(const Block& block);

json write(const Node& node) {
    json out{{"role", node.role}, {"kind", node.kind}, {"code", write(node.code)}};
    if (!node.name.empty()) {
        out["name"] = node.name;
    }
    if (node.nameSpan) {
        out["nameSpan"] = write(*node.nameSpan);
    }
    if (!node.note.empty()) {
        out["note"] = node.note;
    }
    if (node.lines.end > 0) {
        out["lines"] = write(node.lines);
        out["fixed"] = node.fixed;
    }
    if (node.room) {
        out["room"] = {
            {"at", node.room->at}, {"before", node.room->before}, {"after", node.room->after}};
    }
    out["parts"] = json::array();
    for (const Node& part : node.parts) {
        out["parts"].push_back(write(part));
    }
    out["blocks"] = json::array();
    for (const Block& block : node.blocks) {
        out["blocks"].push_back(write(block));
    }
    return out;
}

json write(const Block& block) {
    json steps = json::array();
    for (const Node& step : block.steps) {
        steps.push_back(write(step));
    }
    return {{"role", block.role},
            {"steps", std::move(steps)},
            {"inside", write(block.inside)},
            {"begin", block.begin},
            {"end", block.end ? json(*block.end) : json(nullptr)},
            {"indent", block.indent}};
}

}  // namespace

std::string toJson(const Script& script) {
    const json out{{"problem", script.problem}, {"body", write(script.body)}};
    return out.dump(-1, ' ', false, json::error_handler_t::replace);
}

}  // namespace luauflow
