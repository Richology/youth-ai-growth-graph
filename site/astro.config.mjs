import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  redirects: { "/stories/ridgeline": "/stories/lucas" },
  devToolbar: { enabled: false },
  build: {
    inlineStylesheets: "auto",
  },
  vite: {
    build: {
      target: "es2022",
    },
  },
});
