set(LUAUFLOW_FOLDER "${CMAKE_CURRENT_SOURCE_DIR}" CACHE INTERNAL "")

function(luauflow_use_interface ui)
    file(CONFIGURE OUTPUT "${ui}/luauflow.json" CONTENT [[{
  "compilerOptions": {
    "paths": {
      "luauflow/courage": ["@LUAUFLOW_FOLDER@/plugins/courage/src/courage.ts"],
      "luauflow/*": ["@LUAUFLOW_FOLDER@/ui/src/*"],
      "@getcreact/creact": ["./node_modules/@getcreact/creact"],
      "@getcreact/creact/*": ["./node_modules/@getcreact/creact/dist/*"],
      "react": ["./node_modules/@types/react"]
    }
  }
}
]] @ONLY)
endfunction()
