// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Design reference files (wireframes, Archify diagrams) aren't app code.
    ignores: ['dist/*', 'coverage/*', 'assets/loobly-wireframes/**', 'docs/diagrams/**', '.archify/**'],
  },
  {
    // Plain Node scripts and config files (CommonJS): tell ESLint about the
    // globals Node gives them, so `no-undef` doesn't flag __dirname etc.
    files: ['scripts/**/*.js', '*.config.js'],
    languageOptions: {
      globals: { __dirname: 'readonly', require: 'readonly', module: 'writable', process: 'readonly' },
    },
  },
]);
