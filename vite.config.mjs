import {resolve} from "node:path";
import {defineConfig} from "vite";

// Every HTML page has to be listed, otherwise `vite build` only bundles index.html
const pages = [
  "index",
  "recipe",
  "likes",
  "favourites",
  "profile",
  "add-recipe",
];

export default defineConfig({
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        pages.map((name) => [
          name,
          resolve(import.meta.dirname, `${name}.html`),
        ]),
      ),
    },
  },
  // during development the forward API calls to the Express back end (npm run server)
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
