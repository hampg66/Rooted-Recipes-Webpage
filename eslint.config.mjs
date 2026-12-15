import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**", ".wrangler/**"],
  },
  js.configs.recommended,
  {
    // Express back end
    files: ["**/*.js", "**/*.jsx"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    // front-end files use import/export. back end uses require
    files: [
      "src/main.js",
      "src/comments.js",
      "src/common.js",
      "src/data.js",
      "src/recipe.js",
      "src/profile.js",
      "src/add-recipe.js",
      "src/upload.js",
    ],
    languageOptions: {
      sourceType: "module",
      globals: globals.browser,
    },
  },
  {
    // Vitest test files use import. helpers use require
    files: ["tests/**/*.test.js"],
    languageOptions: {
      sourceType: "module",
      globals: globals.node,
    },
  },
];
