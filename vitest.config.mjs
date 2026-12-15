import {defineConfig} from "vitest/config";

// Back-end unit and API tests
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    // the first run downloads a MongoDB binary mongodb-memory-server
    hookTimeout: 120000,
    testTimeout: 20000,
    // hide the server's JSON request logs
    onConsoleLog: (text) => !text.startsWith('{"time":'),
    coverage: {
      provider: "v8",
      include: [
        "src/index.jsx",
        "src/monitoring.js",
        "src/config/**/*.js",
        "src/models/**/*.js",
      ],
      reporter: ["text", "html", "lcov", "json-summary"],
      reportsDirectory: "coverage",
      thresholds: {statements: 85, branches: 70, functions: 85, lines: 85},
    },
  },
});
