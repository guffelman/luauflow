#pragma once

#include <SDL3/SDL.h>

#include <creact/assets.hpp>
#include <creact/creact.hpp>
#include <filesystem>
#include <functional>
#include <memory>
#include <nlohmann/json.hpp>
#include <string>
#include <string_view>
#include <vector>

#include "stratus/stratus.h"

namespace luauflow {

class Files final : public creact::IAssetSource {
public:
    explicit Files(std::filesystem::path folder) : folder_(std::move(folder)) {}

    bool read(const std::string& name, std::vector<uint8_t>& out) const override;
    [[nodiscard]] bool exists(const std::string& name) const override;

private:
    std::filesystem::path folder_;
};

class Interface final : public creact::IBridgeRouter {
public:
    using Receive = std::function<void(const nlohmann::json&)>;

    Interface(SDL_Window* window, stratus::Device& device, const std::filesystem::path& folder,
              const std::filesystem::path& data, Receive receive);

    void onDispatch(std::string_view text) override;
    void onQuery(std::string name, std::string payload,
                 std::function<void(bool, std::string)> done) override;

    void send(const nlohmann::json& event) { host_->pushEvent(event.dump()); }
    void handle(const SDL_Event& event);
    void resize();
    void tick(float seconds) { host_->tick(seconds); }
    void draw(stratus::CommandList* commands, stratus::TextureHandle target, int width, int height);
    [[nodiscard]] bool stale() const { return host_->needsRedraw(); }

private:
    void connect();

    SDL_Window* window_;
    Files files_;
    Receive receive_;
    std::unique_ptr<creact::Host> host_;
};

}  // namespace luauflow
