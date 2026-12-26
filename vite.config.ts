import { defineConfig } from "vite";

export default defineConfig({
  // relative addresses, so the game also works from a subfolder
  base: "./",
  // a missing picture or sound should be a 404, not the home page
  appType: "mpa",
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
