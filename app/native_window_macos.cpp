#include "native_window.hpp"

#include <SDL3/SDL_error.h>
#include <SDL3/SDL_metal.h>

#include <stdexcept>
#include <string>

namespace luauflow {

stratus::Backend graphicsBackend() { return stratus::Backend::Metal; }

NativeWindow openNativeWindow(SDL_Window* window) {
    NativeWindow out;
    out.view = {SDL_Metal_CreateView(window), &SDL_Metal_DestroyView};
    if (out.view == nullptr) {
        throw std::runtime_error(std::string("graphics: ") + SDL_GetError());
    }
    out.handle = {stratus::WindowSystem::MetalLayer, nullptr, SDL_Metal_GetLayer(out.view.get())};
    return out;
}

}  // namespace luauflow
