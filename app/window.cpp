#include "window.hpp"

#include <algorithm>
#include <array>
#include <stdexcept>
#include <string>
#include <system_error>

#include "files.hpp"
#include "luauflow/api.h"

namespace luauflow {
namespace {

using nlohmann::json;
namespace fs = std::filesystem;

constexpr std::string_view kNamesEnding = ".flow.json";
constexpr int kWidth = 1440;
constexpr int kHeight = 900;
constexpr int kIdleWait = 16;
constexpr float kMaxStep = 0.05F;
constexpr SDL_DialogFileFilter kScripts{"Luau scripts", "luau;lua"};

void check(bool ok) {
    if (!ok) {
        throw std::runtime_error(SDL_GetError());
    }
}

fs::path dataFolder() {
    const std::unique_ptr<char, decltype(&SDL_free)> folder(SDL_GetPrefPath(nullptr, "luauflow"),
                                                            &SDL_free);
    check(folder != nullptr);
    return folder.get();
}

fs::path documentsFolder() {
    const char* documents = SDL_GetUserFolder(SDL_FOLDER_DOCUMENTS);
    return documents != nullptr ? fs::path(documents) : fs::current_path();
}

fs::path projectsFolder(const Plugin& plugin) {
    const fs::path home = dataFolder().parent_path().parent_path() / plugin.home;
    return !plugin.home.empty() && fs::is_directory(home) ? home / plugin.projects
                                                          : documentsFolder();
}

json readFlow(const std::string& text) {
    const std::unique_ptr<const char, decltype(&luauflow_free)> answer(
        luauflow_read(text.data(), text.size()), &luauflow_free);
    return json::parse(answer.get());
}

std::vector<std::string> scriptsIn(const fs::path& folder) {
    std::vector<std::string> out;
    for (auto at = fs::recursive_directory_iterator(folder); at != fs::end(at); ++at) {
        std::error_code problem;
        if (at->is_directory(problem) && at->path().filename().string().starts_with('.')) {
            at.disable_recursion_pending();
        }
        const fs::path type = at->path().extension();
        const bool isScript = type == ".luau" || type == ".lua";
        if (isScript && isInside(at->path(), folder) && at->is_regular_file()) {
            out.push_back(fs::relative(at->path(), folder).generic_string());
        }
    }
    std::ranges::sort(out);
    return out;
}

void SDLCALL picked(void* type, const char* const* files, int) {
    if (files == nullptr || *files == nullptr) {
        return;
    }
    SDL_Event event{};
    event.type = *static_cast<const Uint32*>(type);
    event.user.data1 = SDL_strdup(*files);
    SDL_PushEvent(&event);
}

}  // namespace

Window::Window(WindowOptions options) : options_(std::move(options)) {
    SDL_SetHint(SDL_HINT_MAC_SCROLL_MOMENTUM, "1");
    check(SDL_Init(SDL_INIT_VIDEO));
    openEvent_ = SDL_RegisterEvents(2);
    placeEvent_ = openEvent_ + 1;
    const SDL_WindowFlags hidden = options_.hidden ? SDL_WINDOW_HIDDEN : 0;
    window_ = SDL_CreateWindow("Luau Flow", kWidth, kHeight,
                               SDL_WINDOW_RESIZABLE | SDL_WINDOW_HIGH_PIXEL_DENSITY | hidden);
    check(window_ != nullptr);
    if (!options_.hidden) {
        native_ = openNativeWindow(window_);
    }
    int width = 0;
    int height = 0;
    SDL_GetWindowSizeInPixels(window_, &width, &height);
    device_ = stratus::createDevice({.backend = graphicsBackend(),
                                     .window = native_.handle,
                                     .width = static_cast<std::uint32_t>(width),
                                     .height = static_cast<std::uint32_t>(height)});
    if (device_ == nullptr) {
        throw std::runtime_error("this computer has no graphics card that can draw here");
    }
    const fs::path program = SDL_GetBasePath();
    if (options_.data.empty()) {
        options_.data = dataFolder();
    }
    interface_ = std::make_unique<Interface>(window_, *device_, program / "ui", options_.data,
                                             [this](const json& command) { receive(command); });
}

Window::~Window() {
    device_->waitIdle();
    interface_.reset();
    device_->destroy(target_);
    device_.reset();
    native_ = {};
    SDL_DestroyWindow(window_);
    SDL_Quit();
}

void Window::receive(const json& command) {
    const auto type = command.at("type").get<std::string>();
    if (type == "ready") {
        start();
    } else if (type == "read") {
        const auto text = command.at("text").get<std::string>();
        interface_->send({{"type", "answer"}, {"text", text}, {"answer", readFlow(text)}});
    } else if (type == "open") {
        choose(command.at("folder").get<bool>());
    } else if (type == "place") {
        choosePlace(command.at("folder").get<std::string>());
    } else if (type == "create") {
        create(command);
    } else if (type == "save") {
        save(command.at("name").get<std::string>(), command.at("text").get<std::string>());
    } else if (type == "unsaved") {
        unsaved_ = command.at("count").get<std::size_t>();
    }
}

void Window::start() {
    sendPlugins();
    if (!options_.projects.empty()) {
        interface_->send({{"type", "place"}, {"folder", options_.projects.string()}});
    }
    if (!options_.place.empty()) {
        open(options_.place);
    }
}

void Window::sendPlugins() {
    const fs::path added = options_.data / "plugins";
    FoundPlugins found = readPlugins(std::array{added, fs::path(SDL_GetBasePath()) / "plugins"});
    plugins_ = std::move(found.plugins);
    json all = json::array();
    for (const Plugin& plugin : plugins_) {
        all.push_back({{"id", plugin.id},
                       {"title", plugin.title},
                       {"about", plugin.about},
                       {"version", plugin.version},
                       {"folder", projectsFolder(plugin).string()},
                       {"script", plugin.script}});
    }
    interface_->send({{"type", "plugins"},
                      {"plugins", std::move(all)},
                      {"folder", added.string()},
                      {"documents", documentsFolder().string()}});
    for (const std::string& problem : found.problems) {
        const std::string text = "A plugin cannot be read.\n" + problem;
        SDL_ShowSimpleMessageBox(SDL_MESSAGEBOX_WARNING, "Luau Flow", text.c_str(), window_);
    }
}

void Window::choosePlace(const std::string& from) {
    SDL_ShowOpenFolderDialog(picked, &placeEvent_, window_, from.c_str(), false);
}

void Window::create(const json& project) {
    if (!mayLeave()) {
        return;
    }
    const fs::path place = project.at("place").get<std::string>();
    const fs::path folder = place / project.at("folder").get<std::string>();
    const json& files = project.at("files");
    const bool staysInside =
        isInside(folder, place) && std::ranges::all_of(files, [&folder](const json& file) {
            return isInside(folder / file.at("name").get<std::string>(), folder);
        });
    if (!staysInside) {
        interface_->send(
            {{"type", "refused"}, {"text", "Its files would land outside " + folder.string()}});
        return;
    }
    if (fs::exists(folder)) {
        interface_->send({{"type", "refused"}, {"text", folder.string() + " already exists."}});
        return;
    }
    for (const json& file : files) {
        const fs::path path = folder / file.at("name").get<std::string>();
        if (!writeText(path, file.at("text").get<std::string>())) {
            interface_->send({{"type", "refused"}, {"text", "Cannot write " + path.string()}});
            return;
        }
    }
    open(folder);
}

void Window::choose(bool folder) {
    if (!mayLeave()) {
        return;
    }
    if (folder) {
        SDL_ShowOpenFolderDialog(picked, &openEvent_, window_, nullptr, false);
    } else {
        SDL_ShowOpenFileDialog(picked, &openEvent_, window_, &kScripts, 1, nullptr, false);
    }
}

bool Window::mayLeave() const {
    if (unsaved_ == 0) {
        return true;
    }
    constexpr std::array<SDL_MessageBoxButtonData, 2> kButtons{
        {{SDL_MESSAGEBOX_BUTTON_ESCAPEKEY_DEFAULT, 0, "Go back"}, {0, 1, "Discard changes"}}};
    const std::string text = std::to_string(unsaved_) + " files have changes that are not saved.";
    const SDL_MessageBoxData box{SDL_MESSAGEBOX_WARNING, window_,         "Luau Flow", text.c_str(),
                                 kButtons.size(),        kButtons.data(), nullptr};
    int answer = 0;
    check(SDL_ShowMessageBox(&box, &answer));
    return answer == 1;
}

void Window::open(const fs::path& path) {
    const fs::path place = fs::weakly_canonical(path);
    const bool isFolder = fs::is_directory(place);
    root_ = isFolder ? place : place.parent_path();
    json files = json::array();
    for (const std::string& name :
         isFolder ? scriptsIn(place) : std::vector{place.filename().generic_string()}) {
        const fs::path file = root_ / name;
        const std::string text = fs::exists(file) ? readText(file) : "";
        files.push_back({{"name", name}, {"text", text}, {"body", readFlow(text).at("body")}});
    }
    interface_->send({{"type", "project"},
                      {"folder", isFolder},
                      {"manifest", manifestIn(root_)},
                      {"name", root_.filename().string()},
                      {"files", std::move(files)},
                      {"names", namesBeside(place)}});
}

json Window::manifestIn(const fs::path& folder) const {
    for (const Plugin& plugin : plugins_) {
        const fs::path file = folder / plugin.manifest;
        if (plugin.manifest.empty() || !isInside(file, folder) || !fs::is_regular_file(file)) {
            continue;
        }
        const std::string text = readText(file);
        if (json::parse(text, nullptr, false).is_object()) {
            return {{"name", plugin.manifest}, {"text", text}};
        }
        const std::string problem = file.string() + " cannot be read, so the About page is off.";
        SDL_ShowSimpleMessageBox(SDL_MESSAGEBOX_WARNING, "Luau Flow", problem.c_str(), window_);
    }
    return nullptr;
}

bool Window::mayTouch(const fs::path& file) const {
    return isInside(file, root_) || resolved(file) == names_;
}

json Window::namesBeside(fs::path place) {
    names_ = place += kNamesEnding;
    const fs::path file = names_;
    if (!mayTouch(file)) {
        return nullptr;
    }
    const std::string text = fs::exists(file) ? readText(file) : "";
    const json names = json::parse(text, nullptr, false);
    const bool isGood = names.is_object() && std::ranges::all_of(names, [](const json& name) {
                            return name.is_string() || name.is_object();
                        });
    if (!text.empty() && !isGood) {
        const std::string problem =
            file.string() + " cannot be read, so your own names and descriptions are off.";
        SDL_ShowSimpleMessageBox(SDL_MESSAGEBOX_WARNING, "Luau Flow", problem.c_str(), window_);
        return nullptr;
    }
    return {{"name", fs::relative(file, root_).generic_string()}, {"text", text}};
}

void Window::save(const std::string& name, const std::string& text) {
    const fs::path file = root_ / name;
    if (!mayTouch(file) || !writeText(file, text)) {
        const std::string problem = "Cannot save " + file.string();
        SDL_ShowSimpleMessageBox(SDL_MESSAGEBOX_ERROR, "Luau Flow", problem.c_str(), window_);
        return;
    }
    interface_->send({{"type", "saved"}, {"name", name}, {"text", text}});
}

void Window::handle(const SDL_Event& event) {
    if (event.type == openEvent_) {
        const std::unique_ptr<char, decltype(&SDL_free)> file(static_cast<char*>(event.user.data1),
                                                              &SDL_free);
        open(file.get());
        return;
    }
    if (event.type == placeEvent_) {
        const std::unique_ptr<char, decltype(&SDL_free)> folder(
            static_cast<char*>(event.user.data1), &SDL_free);
        interface_->send({{"type", "place"}, {"folder", folder.get()}});
        return;
    }
    switch (event.type) {
        case SDL_EVENT_QUIT: open_ = !mayLeave(); return;
        case SDL_EVENT_DROP_FILE:
            if (mayLeave()) {
                open(event.drop.data);
            }
            return;
        case SDL_EVENT_WINDOW_RESIZED:
        case SDL_EVENT_WINDOW_PIXEL_SIZE_CHANGED: interface_->resize(); break;
        default: break;
    }
    interface_->handle(event);
}

void Window::resizeTarget(std::uint32_t width, std::uint32_t height) {
    if (width == width_ && height == height_) {
        return;
    }
    device_->resize(width, height);
    if (target_) {
        device_->destroy(target_);
    }
    target_ = device_->createTexture({.format = stratus::TextureFormat::RGBA8,
                                      .width = width,
                                      .height = height,
                                      .renderTarget = true});
    width_ = width;
    height_ = height;
}

void Window::draw() {
    const Uint64 now = SDL_GetTicksNS();
    interface_->tick(std::min(static_cast<float>(now - last_) / SDL_NS_PER_SECOND, kMaxStep));
    last_ = now;
    int width = 0;
    int height = 0;
    SDL_GetWindowSizeInPixels(window_, &width, &height);
    if (width == 0 || height == 0) {
        return;
    }
    resizeTarget(static_cast<std::uint32_t>(width), static_cast<std::uint32_t>(height));
    stratus::CommandList* commands = device_->beginFrame();
    if (commands == nullptr) {
        return;
    }
    interface_->draw(commands, target_, width, height);
    if (native_.handle.system != stratus::WindowSystem::None) {
        commands->blit({.source = target_, .filter = stratus::Filter::Nearest});
    }
    device_->endFrame();
}

std::vector<std::byte> Window::picture(int& width, int& height) const {
    width = static_cast<int>(width_);
    height = static_cast<int>(height_);
    std::vector<std::byte> out(static_cast<std::size_t>(width_) * height_ * 4);
    if (!device_->readTexture(target_, out)) {
        throw std::runtime_error("cannot read the picture back");
    }
    return out;
}

void Window::run() {
    while (open_) {
        SDL_Event event;
        if (SDL_WaitEventTimeout(&event, kIdleWait)) {
            do {
                handle(event);
            } while (SDL_PollEvent(&event));
        }
        draw();
    }
}

}  // namespace luauflow
