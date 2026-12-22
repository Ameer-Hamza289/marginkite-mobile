/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Any *.test file anywhere runs: a test in an unexpected folder must not be skipped in silence.
  testMatch: ['**/*.test.[jt]s?(x)'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  // Every source file counts, so a file without a test cannot hide.
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/__tests__/**', '!src/**/*.test.*'],
  coverageThreshold: { global: { statements: 85, branches: 85, functions: 85, lines: 85 } },
};
