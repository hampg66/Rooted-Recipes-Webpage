import {resolve} from "node:path";
import {defineConfig} from "vite";

// vite only builds index.html unless the other pages are listed here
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
  // in dev, send /api requests to the Express server (npm run server)
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
