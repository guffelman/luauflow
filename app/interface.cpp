#include "interface.hpp"

#include <creact/creact_sdl.h>
#include <creact_stratus/creact_stratus.h>

#include <algorithm>
#include <array>
#include <cctype>
#include <creact/modules/browser_layout.hpp>
#include <creact/modules/svg_raster.hpp>
#include <fstream>
#include <iterator>
#include <optional>
#include <stdexcept>

namespace luauflow {
namespace {

constexpr std::uint64_t kScriptMemory = 512ULL * 1024 * 1024;

std::string utf8(const std::filesystem::path& path) {
    const std::u8string text = path.u8string();
    return {text.begin(), text.end()};
}

std::string systemName() {
    std::string name = SDL_GetPlatform();
    std::ranges::transform(name, name.begin(), [](unsigned char letter) {
        return static_cast<char>(std::tolower(letter));
    });
    return name;
}

}  // namespace

bool Files::exists(const std::string& name) const {
    return !name.empty() && name.find("..") == std::string::npos &&
           std::filesystem::is_regular_file(folder_ / name);
}

bool Files::read(const std::string& name, std::vector<uint8_t>& out) const {
    if (!exists(name)) {
        return false;
    }
    std::ifstream in(folder_ / name, std::ios::binary);
    out.assign(std::istreambuf_iterator<char>(in), {});
    return true;
}

Interface::Interface(SDL_Window* window, stratus::Device& device,
                     const std::filesystem::path& folder, const std::filesystem::path& data,
                     Receive receive)
    : window_(window), files_(folder), receive_(std::move(receive)) {
    creact_stratus::configure({.shaderCacheDirectory = utf8(data / "shaders")});
    creact_stratus_register();
    creact::Host::CreateInfo info;
    info.nativeWindow = window;
    info.nativeDevice = &device;
    info.backend = CREACT_RENDER_BACKEND_EXTERNAL;
    SDL_GetWindowSize(window, &info.logicalWidth, &info.logicalHeight);
    info.deviceScale = SDL_GetWindowPixelDensity(window);
    info.assetsRoot = utf8(folder);
    info.assetSource = &files_;
    info.storageDir = utf8(data / "interface");
    info.router = this;
    info.availableModules = {creact::browserLayout(), creact::svgRaster()};
    info.jsMemoryLimitBytes = kScriptMemory;
    info.conventions.colorScheme = CREACT_COLOR_SCHEME_DARK;
    info.conventions.platform = systemName();
    host_ = std::make_unique<creact::Host>(std::move(info));
    if (!host_->ok()) {
        throw std::runtime_error("interface: " + std::string(host_->lastError()));
    }
    connect();
}

void Interface::connect() {
    host_->setClipboard(
        [](std::string_view text) { return SDL_SetClipboardText(std::string(text).c_str()); },
        [](const creact::Host::ClipboardReadDone& done) {
            const std::unique_ptr<char, decltype(&SDL_free)> text(SDL_GetClipboardText(),
                                                                  &SDL_free);
            done(text != nullptr ? std::optional<std::string>(text.get()) : std::nullopt);
        });
    host_->setCursorSink([](creact_cursor shape) { creact_sdl_set_cursor(shape); });
    host_->setTextInputSink(
        [this](bool active, float x, float y, float width, float height, float) {
            const SDL_Rect area{static_cast<int>(x), static_cast<int>(y), static_cast<int>(width),
                                static_cast<int>(height)};
            if (active) {
                SDL_SetTextInputArea(window_, &area, 0);
                SDL_StartTextInput(window_);
            } else {
                SDL_StopTextInput(window_);
            }
        });
}

void Interface::onDispatch(std::string_view text) { receive_(nlohmann::json::parse(text)); }

void Interface::onQuery(std::string name, std::string,
                        std::function<void(bool, std::string)> done) {
    done(false, "unknown query " + name);
}

void Interface::handle(const SDL_Event& event) {
    std::array<creact_event, 4> events{};
    const std::size_t count = creact_events_from_sdl(&event, SDL_GetWindowPixelDensity(window_),
                                                     events.data(), events.size());
    for (std::size_t index = 0; index < count; ++index) {
        host_->handleEvent(events[index]);
    }
}

void Interface::resize() {
    int width = 0;
    int height = 0;
    SDL_GetWindowSize(window_, &width, &height);
    host_->resize(width, height, SDL_GetWindowPixelDensity(window_));
}

void Interface::draw(stratus::CommandList* commands, stratus::TextureHandle target, int width,
                     int height) {
    creact_stratus::Target out{target, stratus::TextureFormat::RGBA8};
    host_->renderInto(commands, &out, width, height);
}

}  // namespace luauflow
