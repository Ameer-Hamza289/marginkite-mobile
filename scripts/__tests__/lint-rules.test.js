/**
 * @jest-environment node
 */
// A lint limit that silently stops working looks exactly like clean code, so each one is proven here.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const eslint = path.join(root, 'node_modules/eslint/bin/eslint.js');

function brokenRules(code, filePath) {
  const run = spawnSync(
    process.execPath,
    [eslint, '--stdin', '--stdin-filename', filePath, '--format', 'json'],
    { cwd: root, input: code, encoding: 'utf8' },
  );
  if (!run.stdout) throw new Error(run.stderr);
  return JSON.parse(run.stdout)[0].messages.map((message) => message.ruleId);
}

const lines = (count) => Array.from({ length: count }, (_, i) => `export const v${i} = ${i};`);
const longFunction = `export function f() {\n${'  console.log(1);\n'.repeat(60)}}\n`;
const branches = Array.from({ length: 12 }, (_, i) => `  if (n === ${i}) return ${i};`);
const complexFunction = `export function f(n: number) {\n${branches.join('\n')}\n  return 0;\n}\n`;

describe('lint rules', () => {
  jest.setTimeout(60_000);

  it.each([
    ['a long file', 'max-lines', lines(220).join('\n'), 'src/shared/a.ts'],
    ['a long function', 'max-lines-per-function', longFunction, 'src/shared/a.ts'],
    ['a tangled function', 'complexity', complexFunction, 'src/shared/a.ts'],
    ['any', '@typescript-eslint/no-explicit-any', 'export const a: any = 1;\n', 'src/shared/a.ts'],
    [
      'shared code using a feature',
      'no-restricted-imports',
      "export { HomeScreen } from '@/features/home';\n",
      'src/shared/a.ts',
    ],
    [
      'a deep import into another feature',
      'no-restricted-imports',
      "export { HomeScreen } from '@/features/home/HomeScreen';\n",
      'src/features/orders/a.ts',
    ],
    [
      'a relative path into another feature',
      'no-restricted-imports',
      "export { HomeScreen } from '../../home/HomeScreen';\n",
      'src/features/orders/parts/a.ts',
    ],
  ])('rejects %s', (_case, rule, code, filePath) => {
    expect(brokenRules(code, filePath)).toContain(rule);
  });

  it('allows a feature to use another through its public entry', () => {
    const code = "export { HomeScreen } from '@/features/home';\n";

    expect(brokenRules(code, 'src/features/orders/a.ts')).toEqual([]);
  });
});
