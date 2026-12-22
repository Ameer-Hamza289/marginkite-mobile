const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const globals = require('globals');
const prettier = require('eslint-config-prettier/flat');

// Features are used only through their index.ts; inside a feature, imports are relative.
const insideAnotherFeature = {
  group: ['@/features/*/**', '../../*/**', '../../../**'],
  message: "Import another feature through '@/features/<name>', never its inner files.",
};
const anyFeature = {
  group: ['@/features/**', '**/features/**'],
  message: 'Shared code must not depend on a feature.',
};

module.exports = defineConfig([
  globalIgnores(['node_modules', 'coverage', 'android', 'ios', '.expo', 'expo-env.d.ts']),
  expo,
  prettier,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      complexity: ['error', 10],
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-imports': ['error', { patterns: [insideAnotherFeature] }],
    },
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [anyFeature] }] },
  },
  {
    // A describe block is a list of cases, not a function to keep short.
    files: ['**/__tests__/**', 'tests/**'],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
    rules: { 'max-lines-per-function': 'off' },
  },
]);
