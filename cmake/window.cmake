set(SDL_SHARED OFF CACHE BOOL "" FORCE)
set(SDL_STATIC ON CACHE BOOL "" FORCE)
set(SDL_TEST_LIBRARY OFF CACHE BOOL "" FORCE)
FetchContent_Declare(SDL3
    URL https://github.com/libsdl-org/SDL/archive/refs/tags/release-3.4.22.tar.gz
    DOWNLOAD_EXTRACT_TIMESTAMP OFF SYSTEM)

set(CREACT_BACKEND_OPENGL OFF CACHE BOOL "" FORCE)
set(CREACT_BACKEND_SDL3GPU OFF CACHE BOOL "" FORCE)
set(CREACT_BUILD_TESTS OFF CACHE BOOL "" FORCE)
FetchContent_Declare(creact
    URL https://github.com/getcreact/Creact/archive/5b950112028293d480e873e149f19b26afb61f7f.tar.gz
    PATCH_COMMAND "${CMAKE_COMMAND}" -P "${CMAKE_CURRENT_LIST_DIR}/patch_creact.cmake"
    DOWNLOAD_EXTRACT_TIMESTAMP OFF SYSTEM)

set(STRATUS_SLANG ON CACHE BOOL "" FORCE)
set(STRATUS_OPENGL OFF CACHE BOOL "" FORCE)
FetchContent_Declare(stratus
    GIT_REPOSITORY https://github.com/Pucas01/Stratus.git
    GIT_TAG a9fc78c441331b2f4fa6d57c90a9a296b7e3ccb1 SYSTEM)

set(CREACT_STRATUS_BUILD_TESTS OFF CACHE BOOL "" FORCE)
FetchContent_Declare(creact_stratus
    GIT_REPOSITORY https://github.com/Linifadomra/creact-stratus.git
    GIT_TAG 22058c9fb2ac851558794e32decc2b288206b515 SYSTEM)
FetchContent_MakeAvailable(SDL3 stratus creact creact_stratus)

get_target_property(_yoga_options yogacore COMPILE_OPTIONS)
list(TRANSFORM _yoga_options REPLACE "-fno-rtti" "-frtti")
set_target_properties(yogacore PROPERTIES COMPILE_OPTIONS "${_yoga_options}")

if(WIN32)
    set(_native app/native_window_windows.cpp)
elseif(APPLE)
    set(_native app/native_window_macos.cpp)
else()
    set(_native app/native_window_linux.cpp)
endif()
add_executable(luauflow_app app/main.cpp app/window.cpp app/interface.cpp
    app/files.cpp app/plugins.cpp ${_native})
target_link_libraries(luauflow_app PRIVATE luauflow creact::creact creact::stratus
    creact::module_browser_layout creact::module_svg_raster SDL3::SDL3 stratus::stratus
    nlohmann_json::nlohmann_json "$<$<PLATFORM_ID:Darwin>:-framework Cocoa;-framework Metal>")
if(WIN32)
    get_directory_property(_slang_files DIRECTORY "${stratus_SOURCE_DIR}" DEFINITION STRATUS_SLANG_RUNTIME)
    add_custom_command(TARGET luauflow_app POST_BUILD
        COMMAND "${CMAKE_COMMAND}" -E copy_if_different ${_slang_files} "$<TARGET_FILE_DIR:luauflow_app>"
        VERBATIM)
endif()

find_program(LUAUFLOW_BUN bun REQUIRED)
set(_ui "${CMAKE_CURRENT_SOURCE_DIR}/ui")
set(_plugins "${CMAKE_CURRENT_SOURCE_DIR}/plugins")
set(_out "$<TARGET_FILE_DIR:luauflow_app>")
file(GLOB_RECURSE _ui_sources CONFIGURE_DEPENDS "${_ui}/src/*" "${_plugins}/*")
file(GLOB _manifests CONFIGURE_DEPENDS "${_plugins}/*/plugin.json")
set(_plugin_steps)
foreach(_manifest IN LISTS _manifests)
    get_filename_component(_plugin "${_manifest}" DIRECTORY)
    get_filename_component(_name "${_plugin}" NAME)
    list(APPEND _plugin_steps
        COMMAND "${LUAUFLOW_BUN}" build "${_plugin}/src/index.ts" --format=iife --minify
            "--outfile=${_out}/plugins/${_name}/plugin.js"
        COMMAND "${CMAKE_COMMAND}" -E copy_if_different "${_manifest}" "${_out}/plugins/${_name}")
endforeach()
add_custom_command(
    OUTPUT "${CMAKE_CURRENT_BINARY_DIR}/ui.stamp"
    COMMAND "${LUAUFLOW_BUN}" install --frozen-lockfile
    COMMAND "${LUAUFLOW_BUN}" run typecheck
    COMMAND "${LUAUFLOW_BUN}" run build
    COMMAND "${CMAKE_COMMAND}" -E copy_directory "${_ui}/dist" "${_out}/ui"
    ${_plugin_steps}
    COMMAND "${CMAKE_COMMAND}" -E touch "${CMAKE_CURRENT_BINARY_DIR}/ui.stamp"
    DEPENDS ${_ui_sources} "${_ui}/package.json" "${_ui}/bun.lock" "${_ui}/vite.config.ts"
    WORKING_DIRECTORY "${_ui}" VERBATIM)
add_custom_target(luauflow_ui DEPENDS "${CMAKE_CURRENT_BINARY_DIR}/ui.stamp")
add_dependencies(luauflow_app luauflow_ui)
