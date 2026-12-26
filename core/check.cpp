#include <cstdlib>
#include <iostream>
#include <iterator>
#include <string>

#include "luauflow/api.h"

int main() {
    std::string size;
    while (std::getline(std::cin, size)) {
        std::string text(std::stoul(size), '\0');
        std::cin.read(text.data(), static_cast<std::streamsize>(text.size()));
        const char* answer = luauflow_read(text.data(), text.size());
        std::cout << answer << std::endl;
        luauflow_free(answer);
    }
    return EXIT_SUCCESS;
}
