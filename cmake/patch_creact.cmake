function(replace_once file before after)
    file(READ "${file}" _text)
    string(FIND "${_text}" "${after}" _done)
    if(NOT _done EQUAL -1)
        return()
    endif()
    string(FIND "${_text}" "${before}" _at)
    if(_at EQUAL -1)
        message(FATAL_ERROR "creact changed: ${file} no longer has the code this patch replaces")
    endif()
    string(REPLACE "${before}" "${after}" _text "${_text}")
    file(WRITE "${file}" "${_text}")
endfunction()

replace_once(runtime/src/host/host_tree.cpp
    "root_->type = PrimitiveType::Box;"
    "root_->type = PrimitiveType::Box;\n        root_->pointerEventsNone = true;")
replace_once(runtime/src/input/router/pointer_press.cpp
    "        if (!ctx_.alive(hit)) return;\n\n        if (active_ != hit)"
    "        if (!hit) focus_.set(nullptr, text_edit::FocusCause::Pointer);\n        if (!ctx_.alive(hit)) return;\n\n        if (active_ != hit)")

find_package(Git REQUIRED)
set(_patch "${CMAKE_CURRENT_LIST_DIR}/creact_mac_scrolling.patch")
get_filename_component(_above "${CMAKE_CURRENT_SOURCE_DIR}" DIRECTORY)
set(_git "${CMAKE_COMMAND}" -E env "GIT_CEILING_DIRECTORIES=${_above}" "${GIT_EXECUTABLE}" apply)
execute_process(COMMAND ${_git} --reverse --check "${_patch}" RESULT_VARIABLE _missing OUTPUT_QUIET ERROR_QUIET)
if(_missing)
    execute_process(COMMAND ${_git} "${_patch}" COMMAND_ERROR_IS_FATAL ANY)
endif()
