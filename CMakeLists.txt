cmake_minimum_required(VERSION 3.25)
project(Luauflow VERSION 0.1.0 LANGUAGES C CXX)

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Release)
endif()
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

option(LUAUFLOW_BUILD_APP "Build the window" ${PROJECT_IS_TOP_LEVEL})

include(FetchContent)
set(LUAU_BUILD_CLI OFF CACHE BOOL "" FORCE)
set(LUAU_BUILD_TESTS OFF CACHE BOOL "" FORCE)
FetchContent_Declare(luau
    GIT_REPOSITORY https://github.com/luau-lang/luau.git
    GIT_TAG 87276f76eb6c86f977d6ca3c1dc88a9ad7d0896d SYSTEM)
FetchContent_Declare(nlohmann_json
    URL https://github.com/nlohmann/json/releases/download/v3.12.0/json.tar.xz SYSTEM)
FetchContent_MakeAvailable(luau nlohmann_json)

add_library(luauflow SHARED
    core/src/api.cpp core/src/json.cpp core/src/read.cpp core/src/text.cpp core/src/values.cpp
    core/src/watch.cpp)
target_include_directories(luauflow PUBLIC core/include PRIVATE core/src)
target_compile_definitions(luauflow PRIVATE LUAUFLOW_BUILDS_CORE)
target_link_libraries(luauflow PRIVATE Luau.Ast nlohmann_json::nlohmann_json)
set_target_properties(luauflow PROPERTIES CXX_VISIBILITY_PRESET hidden VISIBILITY_INLINES_HIDDEN ON)
target_link_options(luauflow PRIVATE
    "$<$<PLATFORM_ID:Darwin>:LINKER:-exported_symbol,_luauflow_*>"
    "$<$<PLATFORM_ID:Linux>:LINKER:--exclude-libs,ALL,-Bsymbolic>")
target_compile_options(luauflow PRIVATE
    $<$<CXX_COMPILER_ID:MSVC>:/W4>
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wconversion>)

add_executable(luauflow_read core/check.cpp)
target_link_libraries(luauflow_read PRIVATE luauflow)

include(cmake/interface.cmake)
if(LUAUFLOW_BUILD_APP)
    include(cmake/window.cmake)
endif()
