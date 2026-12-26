#pragma once

#include <SDL3/SDL.h>

#include <cstddef>
#include <filesystem>
#include <memory>
#include <string>
#include <vector>

#include "interface.hpp"
#include "native_window.hpp"
#include "plugins.hpp"

namespace luauflow {

struct WindowOptions {
    std::filesystem::path place;
    std::filesystem::path data;
    std::filesystem::path projects;
    bool hidden = false;
};

class Window {
public:
    explicit Window(WindowOptions options);
    ~Window();
    Window(const Window&) = delete;
    Window& operator=(const Window&) = delete;

    void run();
    void handle(const SDL_Event& event);
    void draw();

    [[nodiscard]] SDL_Window* sdl() const { return window_; }
    [[nodiscard]] std::vector<std::byte> picture(int& width, int& height) const;

private:
    void receive(const nlohmann::json& command);
    void start();
    void open(const std::filesystem::path& path);
    void sendPlugins();
    void create(const nlohmann::json& project);
    nlohmann::json manifestIn(const std::filesystem::path& folder) const;
    [[nodiscard]] nlohmann::json namesBeside(std::filesystem::path place);
    [[nodiscard]] bool mayTouch(const std::filesystem::path& file) const;
    void save(const std::string& name, const std::string& text);
    void choose(bool folder);
    void choosePlace(const std::string& from);
    [[nodiscard]] bool mayLeave() const;
    void resizeTarget(std::uint32_t width, std::uint32_t height);

    WindowOptions options_;
    SDL_Window* window_ = nullptr;
    NativeWindow native_;
    std::unique_ptr<stratus::Device> device_;
    stratus::TextureHandle target_;
    std::uint32_t width_ = 0;
    std::uint32_t height_ = 0;
    std::unique_ptr<Interface> interface_;
    Uint64 last_ = SDL_GetTicksNS();
    Uint32 openEvent_ = 0;
    Uint32 placeEvent_ = 0;
    std::vector<Plugin> plugins_;
    std::filesystem::path root_;
    std::filesystem::path names_;
    std::size_t unsaved_ = 0;
    bool open_ = true;
};

}  // namespace luauflow
