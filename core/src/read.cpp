#include <Luau/Ast.h>
#include <Luau/Parser.h>

#include <algorithm>
#include <format>

#include "luauflow/flow.hpp"
#include "values.hpp"

namespace luauflow {
namespace {

constexpr std::string_view kOpens = "do";
constexpr std::string_view kCloses = "end";
constexpr std::string_view kBlank = " \t\r";

class Reader {
public:
    Reader(const Text& text, std::vector<Luau::Location> comments)
        : text_(text),
          comments_(std::move(comments)),
          values_(text,
                  [this](const auto& body, unsigned opens, unsigned closes, std::string role) {
                      return block(body, opens, closes, std::move(role));
                  }) {}

    Block root(const Luau::AstStatBlock& body) {
        Block out = steps(body, 0, text_.lineCount(), isLoose(body, 0, text_.lineCount(), true));
        out.role = "do";
        out.inside = text_.span(0, text_.size());
        out.end = text_.unit(text_.size());
        return out;
    }

private:
    struct Lead {
        std::string note;
        unsigned line = 0;
    };

    [[nodiscard]] bool isLoose(const Luau::AstStatBlock& body, unsigned from, unsigned to,
                               bool isRoot) const {
        return std::ranges::all_of(body.body, [&](const Luau::AstStat* one) {
            const bool isWithin =
                isRoot || (one->location.begin.line >= from && one->location.end.line < to);
            return isWithin && text_.startsLine(one->location) && text_.endsLine(one->location);
        });
    }

    Block group(const Luau::AstStatBlock& body) {
        Luau::Location inside = body.location;
        inside.begin.column += kOpens.size();
        inside.end.column -= kCloses.size();
        return block(body, inside, inside.begin.line, inside.end.line, "do");
    }

    Block block(const Luau::AstStatBlock& body, unsigned opens, unsigned closes, std::string role) {
        return block(body, body.location, opens, closes, std::move(role));
    }

    Block block(const Luau::AstStatBlock& body, const Luau::Location& inside, unsigned opens,
                unsigned closes, std::string role) {
        const bool spreads = closes > opens;
        const bool loose =
            spreads && isLoose(body, opens + 1, closes, false) && startsWithClosing(inside.end);
        Block out = steps(body, opens + 1, closes, loose);
        out.role = std::move(role);
        out.inside = text_.span(inside);
        if (loose) {
            out.end = text_.unit(text_.lineStart(closes));
            if (out.indent.empty()) {
                out.indent = text_.indent(closes) + "\t";
            }
        } else {
            out.indent = text_.indent(opens) + "\t";
        }
        return out;
    }

    [[nodiscard]] bool startsWithClosing(Luau::Position end) const {
        const std::string before = text_.slice(text_.lineStart(end.line), text_.at(end));
        return before.find_first_not_of(kBlank) == std::string::npos;
    }

    Block steps(const Luau::AstStatBlock& body, unsigned from, unsigned to, bool loose) {
        Block out;
        unsigned after = from;
        for (const Luau::AstStat* statement : body.body) {
            Lead lead{.note = "", .line = statement->location.begin.line};
            if (loose) {
                lead = leadOf(statement->location, after);
                addNotes(out, after, lead.line);
            }
            out.steps.push_back(step(*statement, lead, loose));
            after = statement->location.end.line + 1;
        }
        if (loose) {
            addNotes(out, after, to);
            if (!out.steps.empty()) {
                const std::size_t at = body.body.size > 0
                                           ? text_.at(body.body.data[0]->location.begin)
                                           : std::string::npos;
                out.indent = at == std::string::npos
                                 ? text_.indent(from)
                                 : text_.indent(body.body.data[0]->location.begin.line);
            }
        }
        return out;
    }

    void addNotes(Block& out, unsigned from, unsigned to) const {
        for (const Luau::Location& comment : comments_) {
            if (comment.begin.line < from || comment.end.line >= to || !text_.startsLine(comment) ||
                !text_.endsLine(comment)) {
                continue;
            }
            Node note = values_.part("", "note", comment);
            note.lines = text_.span(text_.lineStart(comment.begin.line),
                                    text_.lineStart(comment.end.line + 1));
            out.steps.push_back(std::move(note));
        }
    }

    [[nodiscard]] Lead leadOf(const Luau::Location& place, unsigned after) const {
        Lead out{.note = "", .line = place.begin.line};
        while (out.line > after) {
            const std::string line = text_.line(out.line - 1);
            const std::size_t start = line.find_first_not_of(kBlank);
            if (start == std::string::npos || line.compare(start, 2, "--") != 0 ||
                line.compare(start, 3, "--[") == 0 || line.compare(start, 3, "--!") == 0 ||
                !isComment(out.line - 1)) {
                break;
            }
            const std::size_t words = line.find_first_not_of("- \t", start);
            const std::size_t end = line.find_last_not_of(" \t\r\n");
            const std::string note = words == std::string::npos || words > end
                                         ? ""
                                         : line.substr(words, end + 1 - words);
            out.note = note + (out.note.empty() ? "" : " " + out.note);
            --out.line;
        }
        return out;
    }

    [[nodiscard]] std::string besideOf(Luau::Position end) const {
        const std::string rest = text_.slice(text_.at(end), text_.lineStart(end.line + 1));
        const std::size_t words = rest.find_first_not_of(" \t;-");
        const std::size_t last = rest.find_last_not_of(" \t\r\n");
        return rest.find("--") == std::string::npos || words == std::string::npos || words > last
                   ? ""
                   : rest.substr(words, last + 1 - words);
    }

    [[nodiscard]] bool isComment(unsigned line) const {
        return std::ranges::any_of(comments_, [&](const Luau::Location& one) {
            return one.begin.line == line && one.end.line == line;
        });
    }

    Node step(const Luau::AstStat& statement, const Lead& lead, bool loose) {
        Node out = values_.part("", "unread", statement.location);
        out.note = lead.note;
        if (loose) {
            const std::string beside = besideOf(statement.location.end);
            out.note += (out.note.empty() || beside.empty() ? "" : " ") + beside;
        }
        out.fixed = !loose;
        out.lines = loose ? text_.span(text_.lineStart(lead.line),
                                       text_.lineStart(statement.location.end.line + 1))
                          : out.code;
        fill(out, statement);
        return out;
    }

    void fill(Node& out, const Luau::AstStat& statement) {
        if (const auto* line = statement.as<Luau::AstStatExpr>()) {
            Node call = values_.value("", *line->expr);
            out.kind = call.kind;
            out.name = call.name;
            out.nameSpan = call.nameSpan;
            out.room = call.room;
            out.parts = std::move(call.parts);
        } else if (const auto* local = statement.as<Luau::AstStatLocal>()) {
            out.kind = local->isConst ? "constant" : "local";
            for (const Luau::AstLocal* name : local->vars) {
                out.parts.push_back(values_.binding("name", *name));
            }
            addAll(out, "to", local->values);
        } else if (const auto* set = statement.as<Luau::AstStatAssign>()) {
            out.kind = "set";
            addAll(out, "set", set->vars);
            addAll(out, "to", set->values);
        } else if (const auto* change = statement.as<Luau::AstStatCompoundAssign>()) {
            const Node sign = values_.op(text_.at(change->var->location.end),
                                         text_.at(change->value->location.begin),
                                         Luau::toString(change->op) + "=");
            out.kind = "change";
            out.name = sign.name;
            out.nameSpan = sign.nameSpan;
            out.parts = {values_.value("change", *change->var),
                         values_.value("by", *change->value)};
        } else if (const auto* end = statement.as<Luau::AstStatReturn>()) {
            out.kind = "return";
            addAll(out, "with", end->list);
            const bool isEmpty = end->list.size == 0;
            const std::size_t at = isEmpty
                                       ? text_.at(end->location.begin) + 6
                                       : text_.at(end->list.data[end->list.size - 1]->location.end);
            out.room = Room{text_.unit(at), isEmpty ? " " : ", ", ""};
        } else if (statement.is<Luau::AstStatBreak>()) {
            out.kind = "break";
        } else if (statement.is<Luau::AstStatContinue>()) {
            out.kind = "continue";
        } else {
            fillBlocks(out, statement);
        }
    }

    void fillBlocks(Node& out, const Luau::AstStat& statement) {
        const Luau::Location& place = statement.location;
        if (const auto* check = statement.as<Luau::AstStatIf>()) {
            fillIf(out, *check);
        } else if (const auto* loop = statement.as<Luau::AstStatWhile>()) {
            out.kind = "while";
            out.parts = {values_.value("while", *loop->condition)};
            out.blocks = {block(*loop->body, loop->doLocation.begin.line, place.end.line, "do")};
        } else if (const auto* until = statement.as<Luau::AstStatRepeat>()) {
            out.kind = "repeat";
            out.parts = {values_.value("until", *until->condition)};
            out.blocks = {
                block(*until->body, place.begin.line, until->body->location.end.line, "do")};
        } else if (const auto* count = statement.as<Luau::AstStatFor>()) {
            out.kind = "count";
            out.parts = {values_.binding("name", *count->var), values_.value("from", *count->from),
                         values_.value("to", *count->to)};
            if (count->step != nullptr) {
                out.parts.push_back(values_.value("step", *count->step));
            }
            out.blocks = {block(*count->body, count->doLocation.begin.line, place.end.line, "do")};
        } else if (const auto* each = statement.as<Luau::AstStatForIn>()) {
            out.kind = "each";
            for (const Luau::AstLocal* name : each->vars) {
                out.parts.push_back(values_.binding("name", *name));
            }
            addAll(out, "in", each->values);
            out.blocks = {block(*each->body, each->doLocation.begin.line, place.end.line, "do")};
        } else if (const auto* body = statement.as<Luau::AstStatBlock>()) {
            out.kind = "do";
            out.blocks = {group(*body)};
        } else {
            fillNamed(out, statement);
        }
    }

    void fillNamed(Node& out, const Luau::AstStat& statement) {
        const auto named = [&](const char* kind, const std::string& name,
                               const Luau::Location& at) {
            out.kind = kind;
            out.name = name;
            out.nameSpan = text_.span(at);
        };
        if (const auto* function = statement.as<Luau::AstStatFunction>()) {
            named("function", text_.slice(function->name->location), function->name->location);
            values_.addFunction(out, *function->func);
        } else if (const auto* own = statement.as<Luau::AstStatLocalFunction>()) {
            named("local function", own->name->name.value, own->name->location);
            values_.addFunction(out, *own->func);
        } else if (const auto* alias = statement.as<Luau::AstStatTypeAlias>()) {
            named("type", alias->name.value, alias->nameLocation);
            values_.addGenerics(out, alias->generics, alias->genericPacks);
            out.parts.push_back(values_.type("is", *alias->type));
        } else if (const auto* made = statement.as<Luau::AstStatTypeFunction>()) {
            named("type function", made->name.value, made->nameLocation);
            values_.addFunction(out, *made->body);
        }
    }

    void fillIf(Node& out, const Luau::AstStatIf& check) {
        out.kind = "if";
        const unsigned last = check.location.end.line;
        std::size_t begin = text_.at(check.location.begin);
        const Luau::AstStatIf* now = &check;
        while (now != nullptr) {
            const unsigned opens = now->thenLocation ? now->thenLocation->begin.line
                                                     : now->thenbody->location.begin.line;
            const unsigned closes = now->elseLocation ? now->elseLocation->begin.line : last;
            out.parts.push_back(values_.value(now == &check ? "if" : "or if", *now->condition));
            out.blocks.push_back(block(*now->thenbody, opens, closes, "then"));
            out.blocks.back().begin = text_.unit(begin);
            if (now->elsebody == nullptr) {
                return;
            }
            begin = text_.at(now->elseLocation->begin);
            const auto* next = now->elsebody->as<Luau::AstStatIf>();
            if (next == nullptr) {
                const auto* rest = now->elsebody->as<Luau::AstStatBlock>();
                out.blocks.push_back(block(*rest, closes, last, "else"));
                out.blocks.back().begin = text_.unit(begin);
            }
            now = next;
        }
    }

    void addAll(Node& out, const char* role, const Luau::AstArray<Luau::AstExpr*>& values) const {
        for (const Luau::AstExpr* value : values) {
            out.parts.push_back(values_.value(role, *value));
        }
    }

    const Text& text_;
    std::vector<Luau::Location> comments_;
    Values values_;
};

}  // namespace

Script read(std::string_view source) {
    const Text text(source);
    Luau::Allocator allocator;
    Luau::AstNameTable names(allocator);
    Luau::ParseOptions options;
    options.captureComments = true;
    const Luau::ParseResult parsed =
        Luau::Parser::parse(source.data(), source.size(), names, allocator, options);
    if (!parsed.errors.empty()) {
        const Luau::ParseError& error = parsed.errors.front();
        return {.body = {},
                .problem = std::format("Line {}: {}", error.getLocation().begin.line + 1,
                                       error.getMessage())};
    }
    std::vector<Luau::Location> comments;
    for (const Luau::Comment& comment : parsed.commentLocations) {
        comments.push_back(comment.location);
    }
    return {.body = Reader(text, std::move(comments)).root(*parsed.root), .problem = ""};
}

}  // namespace luauflow
