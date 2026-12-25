import { defineConfig } from "vite";

export default defineConfig({
  // relative addresses, so the game also works from a subfolder
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        // fixed names, because public/sw.js lists them for offline use
        entryFileNames: "lantern.js",
        assetFileNames: "lantern[extname]",
      },
    },
  },
  server: {
    allowedHosts: ["epona.local"],
  },
});
