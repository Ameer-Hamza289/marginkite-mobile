const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');
const globals = require('globals');

const marginkite = require('./scripts/eslint/boundaries');

module.exports = defineConfig([
  globalIgnores(['node_modules', 'coverage', 'android', 'ios', '.expo', 'expo-env.d.ts']),
  expo,
  prettier,
  {
    files: ['**/*.{ts,tsx}'],
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    plugins: { marginkite },
    // An "eslint-disable" comment has no effect in app code: split the code instead.
    linterOptions: { noInlineConfig: true },
    rules: {
      'marginkite/boundaries': 'error',
      complexity: ['error', 10],
      'no-restricted-properties': [
        'error',
        {
          property: 'toSorted',
          message:
            "The phone's JavaScript engine lacks it, and tests cannot show that. Sort a copy.",
        },
      ],
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/shared/ui/Text.tsx', 'src/shared/ui/PullToRefresh.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text'],
              message: "Use Text from '@/shared/ui', which has the app's typeface and sizes.",
            },
            {
              name: 'react-native',
              importNames: ['RefreshControl'],
              message:
                "Use PullToRefresh from '@/shared/ui', which does not crash on a closing page.",
            },
          ],
        },
      ],
      // Given these props, a list or scroll view builds its own RefreshControl, which brings the crash back.
      'no-restricted-syntax': [
        'error',
        ...['name.name', 'name.property.name'].flatMap((name) =>
          ['onRefresh', 'refreshing'].map((prop) => ({
            selector: `JSXOpeningElement[${name}=/^(FlatList|ScrollView|SectionList|VirtualizedList)$/] > JSXAttribute[name.name='${prop}']`,
            message:
              "Pass refreshControl={<PullToRefresh />} from '@/shared/ui', which does not crash on a closing page.",
          })),
        ),
      ],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Program', message: 'Write this in TypeScript.' },
      ],
    },
  },
  {
    files: ['**/__tests__/**', '**/*.test.*', 'tests/**', 'e2e/**', 'scripts/**', '*.config.js'],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
    // A describe block is a list of cases, not a function to keep short.
    rules: { 'max-lines-per-function': 'off' },
  },
]);
