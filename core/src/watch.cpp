#include <Luau/Ast.h>
#include <Luau/Parser.h>

#include <algorithm>
#include <format>
#include <utility>

#include "luauflow/flow.hpp"
#include "text.hpp"

namespace luauflow {
namespace {

enum class Place { Close, After, Step, Open };

struct Insert {
    std::size_t at = 0;
    Place place = Place::Step;
    std::string code;
};

bool isPlain(const Luau::AstExpr& value) {
    if (const auto* group = value.as<Luau::AstExprGroup>()) {
        return isPlain(*group->expr);
    }
    if (const auto* unary = value.as<Luau::AstExprUnary>()) {
        return isPlain(*unary->expr);
    }
    return value.is<Luau::AstExprConstantNil>() || value.is<Luau::AstExprConstantBool>() ||
           value.is<Luau::AstExprConstantNumber>() || value.is<Luau::AstExprConstantString>() ||
           value.is<Luau::AstExprFunction>() || value.is<Luau::AstExprTable>() ||
           value.is<Luau::AstExprVarargs>();
}

bool isField(const Luau::AstExpr& value) {
    if (const auto* field = value.as<Luau::AstExprIndexName>()) {
        return isField(*field->expr);
    }
    return value.is<Luau::AstExprLocal>();
}

class Watcher : public Luau::AstVisitor {
public:
    explicit Watcher(const Text& text) : text_(text) {}

    [[nodiscard]] std::vector<Insert> take() {
        std::ranges::stable_sort(
            inserts_, {}, [](const Insert& insert) { return std::pair(insert.at, insert.place); });
        return std::move(inserts_);
    }

    bool visit(Luau::AstStatBlock* block) override {
        for (const Luau::AstStat* step : block->body) {
            if (step->is<Luau::AstStatTypeAlias>() || step->is<Luau::AstStatTypeFunction>()) {
                continue;
            }
            const std::size_t at = text_.at(step->location.begin);
            inserts_.push_back({at, Place::Step, std::format("__flow.step({});", text_.unit(at))});
        }
        return true;
    }

    bool visit(Luau::AstStatExpr* step) override {
        seeArguments(*step->expr);
        return true;
    }

    bool visit(Luau::AstStatLocal* step) override { return seeAll(step->values); }
    bool visit(Luau::AstStatAssign* step) override {
        seeAll(step->values);
        seeAfter(*step, step->vars);
        return true;
    }

    bool visit(Luau::AstStatReturn* step) override { return seeAll(step->list); }

    bool visit(Luau::AstStatCompoundAssign* step) override {
        see(*step->value);
        seeAfter(*step, {&step->var, 1});
        return true;
    }

    bool visit(Luau::AstStatIf* step) override { return seeCheck(*step->condition); }
    bool visit(Luau::AstStatWhile* step) override { return seeCheck(*step->condition); }
    bool visit(Luau::AstStatRepeat* step) override { return seeCheck(*step->condition); }

    bool visit(Luau::AstStatFor* step) override {
        see(*step->from);
        see(*step->to);
        return true;
    }

private:
    template <typename Look>
    void wrap(const Luau::AstExpr& value, Look inside) {
        if (isPlain(value)) {
            return;
        }
        const std::size_t begin = text_.at(value.location.begin);
        const std::size_t end = text_.at(value.location.end);
        inserts_.push_back({begin, Place::Open,
                            std::format("__flow.see({},{},", text_.unit(begin), text_.unit(end))});
        inside();
        inserts_.push_back({end, Place::Close, ")"});
    }

    void see(const Luau::AstExpr& value) {
        wrap(value, [&] { seeArguments(value); });
    }

    void seeAfter(const Luau::AstStat& step, const Luau::AstArray<Luau::AstExpr*>& targets) {
        std::string code;
        for (const Luau::AstExpr* target : targets) {
            if (isField(*target)) {
                const Span span = text_.span(target->location);
                code += std::format("__flow.see({},{},{});", span.begin, span.end,
                                    text_.slice(target->location));
            }
        }
        if (code.empty()) {
            return;
        }
        const std::string_view separator = step.hasSemicolon ? "" : ";";
        inserts_.push_back(
            {text_.at(step.location.end), Place::After, std::format("{}{}", separator, code)});
    }

    bool seeAll(const Luau::AstArray<Luau::AstExpr*>& values) {
        for (const Luau::AstExpr* value : values) {
            see(*value);
        }
        return true;
    }

    void seeArguments(const Luau::AstExpr& value) {
        if (const auto* call = value.as<Luau::AstExprCall>()) {
            seeAll(call->args);
        }
    }

    bool seeCheck(const Luau::AstExpr& check) {
        wrap(check, [&] {
            if (const auto* pair = check.as<Luau::AstExprBinary>()) {
                seeCheck(*pair->left);
                seeCheck(*pair->right);
            } else if (const auto* group = check.as<Luau::AstExprGroup>()) {
                seeCheck(*group->expr);
            } else if (const auto* turned = check.as<Luau::AstExprUnary>()) {
                seeCheck(*turned->expr);
            } else {
                seeArguments(check);
            }
        });
        return true;
    }

    const Text& text_;
    std::vector<Insert> inserts_;
};

}  // namespace

std::optional<std::string> watched(std::string_view source, std::string_view setup) {
    Luau::Allocator allocator;
    Luau::AstNameTable names(allocator);
    const Luau::ParseResult parsed =
        Luau::Parser::parse(source.data(), source.size(), names, allocator);
    if (!parsed.errors.empty() || parsed.root->body.size == 0) {
        return std::nullopt;
    }
    const Text text(source);
    Watcher watcher(text);
    parsed.root->visit(&watcher);

    std::string out;
    std::size_t from = 0;
    bool isFirst = true;
    for (const auto& [at, place, code] : watcher.take()) {
        out += source.substr(from, at - from);
        if (std::exchange(isFirst, false)) {
            out += std::format("local __flow = {};", setup);
        }
        out += code;
        from = at;
    }
    out += source.substr(from);
    return read(out).problem.empty() ? std::optional(out) : std::nullopt;
}

}  // namespace luauflow
