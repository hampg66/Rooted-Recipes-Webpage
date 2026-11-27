import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["dist/**", "node_modules/**"],
  },
  js.configs.recommended,
  {
    files: ["**/*.js"],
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
    // Front-end scripts are ES modules loaded by the HTML pages (the back end is CommonJS)
    files: [
      "src/main.js",
      "src/common.js",
      "src/data.js",
      "src/recipe.js",
      "src/profile.js",
      "src/add-recipe.js",
    ],
    languageOptions: {
      sourceType: "module",
      globals: globals.browser,
    },
  },
];
