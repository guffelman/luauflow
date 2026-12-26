#include <SDL3/SDL_main.h>

#include <cstdlib>
#include <exception>

#include "window.hpp"

int main(int count, char** arguments) {
    try {
        luauflow::WindowOptions options;
        if (count > 1) {
            options.place = arguments[1];
        }
        luauflow::Window(options).run();
        return EXIT_SUCCESS;
    } catch (const std::exception& error) {
        SDL_ShowSimpleMessageBox(SDL_MESSAGEBOX_ERROR, "Luau Flow", error.what(), nullptr);
        return EXIT_FAILURE;
    }
}
