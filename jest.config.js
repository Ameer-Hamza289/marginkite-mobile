const preset = require('jest-expo/jest-preset');

// The fake server (msw) and its helpers ship as ES modules, which Jest only loads once they are transformed.
// They are added to the preset's own list of packages to transform, so that list keeps up with Expo.
const fakeServer = ['msw', '@mswjs', 'rettime', 'until-async', '@open-draft'].join('|');
const [skipped, ...others] = preset.transformIgnorePatterns;

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // The first test of a suite that renders the whole app can take several seconds on a cold CI machine.
  testTimeout: 20000,
  // Any *.test file anywhere runs: a test in an unexpected folder must not be skipped in silence.
  testMatch: ['**/*.test.[jt]s?(x)'],
  setupFilesAfterEnv: ['<rootDir>/tests/support/setup.ts'],
  transform: { ...preset.transform, '\\.mjs$': preset.transform['\\.[jt]sx?$'] },
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'json', 'mjs'],
  transformIgnorePatterns: [skipped.replace('(?!(', `(?!(${fakeServer}|`), ...others],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  // Every source file counts, so a file without a test cannot hide.
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/__tests__/**', '!src/**/*.test.*'],
  coverageThreshold: { global: { statements: 85, branches: 85, functions: 85, lines: 85 } },
};
