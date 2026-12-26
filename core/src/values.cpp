#include "values.hpp"

#include <algorithm>

#include <utility>

namespace luauflow {
namespace {

constexpr std::string_view kBlank = " \t\r\n";

std::string words(const Luau::AstName& name) { return name.value == nullptr ? "" : name.value; }

Luau::Location between(Luau::Position begin, Luau::Position end) { return {begin, end}; }

std::size_t signAt(const std::string& gap, const std::string& sign) {
    for (std::size_t at = 0; at < gap.size(); ++at) {
        if (gap.compare(at, 2, "--") == 0 && sign != "--") {
            const bool isLong = gap.compare(at, 4, "--[[") == 0;
            const std::size_t end = gap.find(isLong ? "]]" : "\n", at);
            if (end == std::string::npos) {
                break;
            }
            at = end + (isLong ? 1 : 0);
        } else if (gap.compare(at, sign.size(), sign) == 0) {
            return at;
        }
    }
    return std::string::npos;
}

}  // namespace

Node Values::part(std::string role, std::string kind, const Luau::Location& place) const {
    Node out;
    out.role = std::move(role);
    out.kind = std::move(kind);
    out.code = text_.span(place);
    return out;
}

Node Values::name(std::string role, const std::string& name, const Luau::Location& place) const {
    Node out = part(std::move(role), "name", place);
    out.name = name;
    return out;
}

Node Values::op(std::size_t from, std::size_t to, const std::string& sign) const {
    Node out;
    out.name = sign;
    const std::size_t found = signAt(text_.slice(from, to), sign);
    if (found != std::string::npos) {
        out.nameSpan = text_.span(from + found, from + found + sign.size());
    }
    return out;
}

std::optional<Room> Values::roomBefore(const Luau::Location& place, char closing,
                                       bool empty) const {
    const std::string whole = text_.slice(place);
    if (whole.empty() || whole.back() != closing) {
        return std::nullopt;
    }
    const std::size_t close = text_.at(place.end) - 1;
    const std::string inside = whole.substr(0, whole.size() - 1);
    const bool spreads = whole.find('\n') != std::string::npos;
    const std::size_t last = inside.find_last_not_of(kBlank);
    const std::size_t at = close - (inside.size() - 1 - last);
    if (spreads && text_.startsLine(between(place.end, place.end)) == false) {
        const std::string before = text_.slice(text_.lineStart(place.end.line), close);
        if (before.find_first_not_of(kBlank) == std::string::npos) {
            const bool ended = empty || inside[last] == ',' || inside[last] == ';';
            const std::string lastLine = inside.substr(inside.rfind('\n', last) + 1);
            if (lastLine.find("--") != std::string::npos) {
                return ended ? std::optional(Room{text_.unit(text_.lineStart(place.end.line)),
                                                  before + "\t", ",\n"})
                             : std::nullopt;
            }
            return Room{text_.unit(at), (ended ? "\n" : ",\n") + before + "\t", ended ? "," : ""};
        }
    }
    const bool ended = empty || inside[last] == ',' || inside[last] == ';';
    return Room{text_.unit(at), ended ? (empty ? "" : " ") : ", ", ""};
}

Node Values::binding(std::string role, const Luau::AstLocal& local) const {
    Node out = name(std::move(role), words(local.name), local.location);
    out.kind = "binding";
    if (local.annotation != nullptr) {
        out.parts.push_back(type("type", *local.annotation));
    }
    return out;
}

void Values::addAttributes(Node& out, const Luau::AstArray<Luau::AstAttr*>& attributes) const {
    for (const Luau::AstAttr* attribute : attributes) {
        Node one = part("attribute", "attribute", attribute->location);
        for (const Luau::AstExpr* argument : attribute->args) {
            one.parts.push_back(value("argument", *argument));
        }
        out.parts.push_back(std::move(one));
    }
}

void Values::addGenerics(Node& out, const Luau::AstArray<Luau::AstGenericType*>& types,
                         const Luau::AstArray<Luau::AstGenericTypePack*>& packs) const {
    for (const Luau::AstGenericType* one : types) {
        Node added = name("generic", words(one->name), one->location);
        if (one->defaultValue != nullptr) {
            added.parts.push_back(type("default", *one->defaultValue));
        }
        out.parts.push_back(std::move(added));
    }
    for (const Luau::AstGenericTypePack* one : packs) {
        Node added = name("generic", words(one->name) + "...", one->location);
        if (one->defaultValue != nullptr) {
            added.parts.push_back(pack("default", *one->defaultValue));
        }
        out.parts.push_back(std::move(added));
    }
}

void Values::addFunction(Node& out, const Luau::AstExprFunction& function) const {
    addAttributes(out, function.attributes);
    addGenerics(out, function.generics, function.genericPacks);
    for (const Luau::AstLocal* argument : function.args) {
        out.parts.push_back(binding("setting", *argument));
    }
    if (function.vararg) {
        Node rest = name("setting", "...", function.varargLocation);
        if (function.varargAnnotation != nullptr) {
            rest.parts.push_back(pack("type", *function.varargAnnotation));
        }
        out.parts.push_back(std::move(rest));
    }
    if (function.returnAnnotation != nullptr) {
        out.parts.push_back(pack("gives", *function.returnAnnotation));
    }
    if (function.argLocation && !function.vararg) {
        out.room = roomBefore(*function.argLocation, ')', function.args.size == 0);
    }
    out.blocks.push_back(block_(*function.body, function.body->location.begin.line,
                                function.location.end.line, "do"));
}

void Values::fillCall(Node& out, const Luau::AstExprCall& call) const {
    out.kind = "call";
    out.name = text_.slice(call.func->location);
    out.nameSpan = text_.span(call.func->location);
    out.parts.push_back(value("function", *call.func));
    for (const Luau::AstTypeOrPack& one : call.typeArguments) {
        out.parts.push_back(typeOrPack("type", one));
    }
    for (const Luau::AstExpr* argument : call.args) {
        out.parts.push_back(value("argument", *argument));
    }
    out.room = roomBefore({call.argLocation.begin, call.location.end}, ')', call.args.size == 0);
}

Luau::Position Values::keyStart(const Luau::AstExprTable& table,
                                const Luau::AstExprTable::Item& item) const {
    Luau::Position begin = item.key->location.begin;
    if (item.kind != Luau::AstExprTable::Item::General) {
        return begin;
    }
    const std::string before = text_.slice(between(table.location.begin, begin));
    const std::string gap = before.substr(before.rfind('['));
    const auto lines = static_cast<unsigned>(std::ranges::count(gap, '\n'));
    if (lines > 0) {
        const std::string first = text_.line(begin.line - lines);
        return {begin.line - lines, static_cast<unsigned>(first.rfind('['))};
    }
    begin.column -= static_cast<unsigned>(gap.size());
    return begin;
}

void Values::fillTable(Node& out, const Luau::AstExprTable& table) const {
    out.kind = "table";
    for (const Luau::AstExprTable::Item& item : table.items) {
        if (item.key == nullptr) {
            out.parts.push_back(value("item", *item.value));
            continue;
        }
        Node entry =
            part("entry", "entry", between(keyStart(table, item), item.value->location.end));
        if (item.kind == Luau::AstExprTable::Item::Record) {
            entry.parts.push_back(name("key", text_.slice(item.key->location), item.key->location));
        } else {
            entry.parts.push_back(value("key", *item.key));
        }
        entry.parts.push_back(value("value", *item.value));
        out.parts.push_back(std::move(entry));
    }
    out.room = roomBefore(table.location, '}', table.items.size == 0);
}

Node Values::value(std::string role, const Luau::AstExpr& value) const {
    Node out = part(std::move(role), "unread", value.location);
    const auto add = [&](const char* as, const Luau::AstExpr* one) {
        out.parts.push_back(this->value(as, *one));
    };
    if (const auto* group = value.as<Luau::AstExprGroup>()) {
        out.kind = "group";
        add("value", group->expr);
    } else if (value.is<Luau::AstExprConstantNil>()) {
        out.kind = "nothing";
    } else if (value.is<Luau::AstExprConstantBool>()) {
        out.kind = "yes or no";
    } else if (value.is<Luau::AstExprConstantNumber>() ||
               value.is<Luau::AstExprConstantInteger>()) {
        out.kind = "number";
    } else if (value.is<Luau::AstExprConstantString>()) {
        out.kind = "text";
    } else if (value.is<Luau::AstExprLocal>() || value.is<Luau::AstExprGlobal>()) {
        out.kind = "name";
        out.name = text_.slice(value.location);
    } else if (value.is<Luau::AstExprVarargs>()) {
        out.kind = "rest";
    } else if (const auto* call = value.as<Luau::AstExprCall>()) {
        fillCall(out, *call);
    } else if (const auto* field = value.as<Luau::AstExprIndexName>()) {
        out.kind = "field";
        out.name = words(field->index);
        out.nameSpan = text_.span(field->indexLocation);
        add("of", field->expr);
    } else if (const auto* item = value.as<Luau::AstExprIndexExpr>()) {
        out.kind = "item";
        add("of", item->expr);
        add("key", item->index);
    } else if (const auto* function = value.as<Luau::AstExprFunction>()) {
        out.kind = "function";
        addFunction(out, *function);
    } else if (const auto* table = value.as<Luau::AstExprTable>()) {
        fillTable(out, *table);
    } else if (const auto* unary = value.as<Luau::AstExprUnary>()) {
        const Node sign = op(text_.at(value.location.begin), text_.at(unary->expr->location.begin),
                             Luau::toString(unary->op));
        out.kind = "unary";
        out.name = sign.name;
        out.nameSpan = sign.nameSpan;
        add("value", unary->expr);
    } else if (const auto* binary = value.as<Luau::AstExprBinary>()) {
        const Node sign = op(text_.at(binary->left->location.end),
                             text_.at(binary->right->location.begin), Luau::toString(binary->op));
        out.kind = "binary";
        out.name = sign.name;
        out.nameSpan = sign.nameSpan;
        add("left", binary->left);
        add("right", binary->right);
    } else if (const auto* cast = value.as<Luau::AstExprTypeAssertion>()) {
        out.kind = "cast";
        add("value", cast->expr);
        out.parts.push_back(type("type", *cast->annotation));
    } else if (const auto* choice = value.as<Luau::AstExprIfElse>()) {
        out.kind = "choice";
        add("if", choice->condition);
        add("then", choice->trueExpr);
        add("else", choice->falseExpr);
    } else if (const auto* format = value.as<Luau::AstExprInterpString>()) {
        out.kind = "filled text";
        for (const Luau::AstExpr* one : format->expressions) {
            add("filled in", one);
        }
    } else if (const auto* typed = value.as<Luau::AstExprInstantiate>()) {
        out.kind = "typed";
        add("value", typed->expr);
        for (const Luau::AstTypeOrPack& one : typed->typeArguments) {
            out.parts.push_back(typeOrPack("type", one));
        }
    }
    return out;
}

Node Values::typeOrPack(std::string role, const Luau::AstTypeOrPack& one) const {
    return one.type != nullptr ? type(std::move(role), *one.type)
                               : pack(std::move(role), *one.typePack);
}

Node Values::pack(std::string role, const Luau::AstTypePack& pack) const {
    Node out = part(std::move(role), "unread type", pack.location);
    if (const auto* list = pack.as<Luau::AstTypePackExplicit>()) {
        out.kind = "type list";
        for (const Luau::AstType* one : list->typeList.types) {
            out.parts.push_back(type("type", *one));
        }
        if (list->typeList.tailType != nullptr) {
            out.parts.push_back(this->pack("rest", *list->typeList.tailType));
        }
    } else if (const auto* rest = pack.as<Luau::AstTypePackVariadic>()) {
        out.kind = "type of the rest";
        out.parts.push_back(type("type", *rest->variadicType));
    } else if (const auto* generic = pack.as<Luau::AstTypePackGeneric>()) {
        out.kind = "type name";
        out.name = words(generic->genericName) + "...";
    }
    return out;
}

void Values::fillTypeTable(Node& out, const Luau::AstTypeTable& table) const {
    out.kind = "type table";
    for (const Luau::AstTableProp& field : table.props) {
        Node one =
            part("field", "type field", between(field.location.begin, field.type->location.end));
        one.name = words(field.name);
        one.parts.push_back(name("key", one.name, field.location));
        one.parts.push_back(type("type", *field.type));
        out.parts.push_back(std::move(one));
    }
    if (table.indexer != nullptr) {
        Node one = part("field", "type items", table.indexer->location);
        one.parts.push_back(type("key", *table.indexer->indexType));
        one.parts.push_back(type("type", *table.indexer->resultType));
        out.parts.push_back(std::move(one));
    }
    out.room = roomBefore(table.location, '}', table.props.size == 0 && table.indexer == nullptr);
}

void Values::fillTypeFunction(Node& out, const Luau::AstTypeFunction& function) const {
    out.kind = "type function";
    addAttributes(out, function.attributes);
    addGenerics(out, function.generics, function.genericPacks);
    for (std::size_t at = 0; at < function.argTypes.types.size; ++at) {
        const Luau::AstType& one = *function.argTypes.types.data[at];
        const auto* label = at < function.argNames.size ? &function.argNames.data[at] : nullptr;
        if (label == nullptr || !*label) {
            out.parts.push_back(type("setting", one));
            continue;
        }
        const auto& [word, place] = **label;
        Node named = part("setting", "type field", between(place.begin, one.location.end));
        named.name = words(word);
        named.parts = {name("key", named.name, place), type("type", one)};
        out.parts.push_back(std::move(named));
    }
    if (function.argTypes.tailType != nullptr) {
        out.parts.push_back(pack("setting", *function.argTypes.tailType));
    }
    out.parts.push_back(pack("gives", *function.returnTypes));
}

Node Values::type(std::string role, const Luau::AstType& type) const {
    Node out = part(std::move(role), "unread type", type.location);
    const auto addAll = [&](const char* kind, const Luau::AstArray<Luau::AstType*>& types) {
        out.kind = kind;
        for (const Luau::AstType* one : types) {
            out.parts.push_back(this->type("type", *one));
        }
    };
    if (const auto* reference = type.as<Luau::AstTypeReference>()) {
        out.kind = "type name";
        out.name =
            (reference->prefix ? words(*reference->prefix) + "." : "") + words(reference->name);
        for (const Luau::AstTypeOrPack& one : reference->parameters) {
            out.parts.push_back(typeOrPack("type", one));
        }
    } else if (const auto* table = type.as<Luau::AstTypeTable>()) {
        fillTypeTable(out, *table);
    } else if (const auto* function = type.as<Luau::AstTypeFunction>()) {
        fillTypeFunction(out, *function);
    } else if (const auto* like = type.as<Luau::AstTypeTypeof>()) {
        out.kind = "type of a value";
        out.parts.push_back(value("value", *like->expr));
    } else if (type.is<Luau::AstTypeOptional>()) {
        out.kind = "type or nothing";
    } else if (const auto* either = type.as<Luau::AstTypeUnion>()) {
        addAll("either type", either->types);
    } else if (const auto* both = type.as<Luau::AstTypeIntersection>()) {
        addAll("both types", both->types);
    } else if (type.is<Luau::AstTypeSingletonBool>() || type.is<Luau::AstTypeSingletonString>()) {
        out.kind = "exact type";
    } else if (const auto* group = type.as<Luau::AstTypeGroup>()) {
        out.kind = "type group";
        out.parts.push_back(this->type("type", *group->type));
    }
    return out;
}

}  // namespace luauflow
