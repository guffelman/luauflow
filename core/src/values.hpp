#pragma once

#include <Luau/Ast.h>

#include <functional>
#include <string>
#include <vector>

#include "text.hpp"

namespace luauflow {

using ReadBlock = std::function<Block(const Luau::AstStatBlock& body, unsigned opens,
                                      unsigned closes, std::string role)>;

class Values {
public:
    Values(const Text& text, ReadBlock block) : text_(text), block_(std::move(block)) {}

    [[nodiscard]] Node value(std::string role, const Luau::AstExpr& value) const;
    [[nodiscard]] Node type(std::string role, const Luau::AstType& type) const;
    [[nodiscard]] Node binding(std::string role, const Luau::AstLocal& local) const;
    [[nodiscard]] Node name(std::string role, const std::string& name,
                            const Luau::Location& place) const;
    [[nodiscard]] Node part(std::string role, std::string kind, const Luau::Location& place) const;
    [[nodiscard]] Node op(std::size_t from, std::size_t to, const std::string& sign) const;
    void addFunction(Node& out, const Luau::AstExprFunction& function) const;
    void addGenerics(Node& out, const Luau::AstArray<Luau::AstGenericType*>& types,
                     const Luau::AstArray<Luau::AstGenericTypePack*>& packs) const;
    [[nodiscard]] std::optional<Room> roomBefore(const Luau::Location& place, char closing,
                                                 bool empty) const;

private:
    void fillCall(Node& out, const Luau::AstExprCall& call) const;
    [[nodiscard]] Luau::Position keyStart(const Luau::AstExprTable& table,
                                          const Luau::AstExprTable::Item& item) const;
    void fillTable(Node& out, const Luau::AstExprTable& table) const;
    void fillTypeTable(Node& out, const Luau::AstTypeTable& table) const;
    void fillTypeFunction(Node& out, const Luau::AstTypeFunction& function) const;
    void addAttributes(Node& out, const Luau::AstArray<Luau::AstAttr*>& attributes) const;
    [[nodiscard]] Node pack(std::string role, const Luau::AstTypePack& pack) const;
    [[nodiscard]] Node typeOrPack(std::string role, const Luau::AstTypeOrPack& one) const;

    const Text& text_;
    ReadBlock block_;
};

}  // namespace luauflow
