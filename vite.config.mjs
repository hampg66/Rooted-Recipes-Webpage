import { defineConfig } from "vite";

// during development the forward API calls to the Express back end (npm run server)
export default defineConfig({
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
