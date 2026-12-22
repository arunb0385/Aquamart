import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

export default [
    {
        files: ["src/**/*.{js,jsx}"],
        languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
        plugins: { react, "react-hooks": reactHooks },
        rules: {
            ...js.configs.recommended.rules,
            "react/jsx-uses-vars": "error",
            "react/jsx-no-undef": "error",
            "react-hooks/rules-of-hooks": "error",
            "react-hooks/exhaustive-deps": "warn",
        },
    },
];
