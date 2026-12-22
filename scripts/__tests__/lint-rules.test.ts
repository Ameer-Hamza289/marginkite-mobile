/**
 * @jest-environment node
 */
// A lint limit that silently stops working looks exactly like clean code, so each one is proven here.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const eslint = path.join(root, 'node_modules/eslint/bin/eslint.js');

type LintResult = { messages: { ruleId: string }[] };

function brokenRules(code: string, filePath: string): string[] {
  const run = spawnSync(
    process.execPath,
    [eslint, '--stdin', '--stdin-filename', filePath, '--format', 'json'],
    { cwd: root, input: code, encoding: 'utf8' },
  );
  if (!run.stdout) throw new Error(run.stderr);
  const [result] = JSON.parse(run.stdout) as LintResult[];
  return result?.messages.map((message) => message.ruleId) ?? [];
}

const lines = (count: number) =>
  Array.from({ length: count }, (_, i) => `export const v${i} = ${i};`);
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
  ])('rejects %s', (_case, rule, code, filePath) => {
    expect(brokenRules(code, filePath)).toContain(rule);
  });

  const BOUNDARY = 'marginkite/boundaries';
  const from = (specifier: string) => `export * from '${specifier}';\n`;
  const lazy = (specifier: string) => `export const load = () => import('${specifier}');\n`;

  it.each([
    ['shared using a feature', from('@/features/home'), 'src/shared/a.ts'],
    ['shared using a feature lazily', lazy('@/features/home'), 'src/shared/a.ts'],
    ['shared using a feature from plain JS', from('../features/home'), 'src/shared/a.js'],
    ['a deep import by alias', from('@/features/home/HomeScreen'), 'src/features/orders/a.ts'],
    ['a sibling path into a feature', from('../home/HomeScreen'), 'src/features/orders/a.ts'],
    ['a longer path into a feature', from('../../home/HomeScreen'), 'src/features/orders/x/a.ts'],
    ['a lazy deep import', lazy('@/features/home/HomeScreen'), 'src/features/orders/a.ts'],
    ['a route reaching inside a feature', from('../features/home/HomeScreen'), 'src/app/a.ts'],
    ['a feature using a route', from('@/app/_layout'), 'src/features/orders/a.ts'],
    ['shared using a route', from('@/app/_layout'), 'src/shared/a.ts'],
  ])('rejects %s', (_case, code, filePath) => {
    expect(brokenRules(code, filePath)).toContain(BOUNDARY);
  });

  it.each([
    ['a feature by its public entry', from('@/features/home'), 'src/features/orders/a.ts'],
    ['shared code', from('@/shared/ui'), 'src/features/orders/a.ts'],
    ['its own files, however deep', from('../../hooks/useX'), 'src/features/orders/x/y/a.ts'],
    ['a package', from('react-native'), 'src/shared/a.ts'],
  ])('allows a feature or shared file to use %s', (_case, code, filePath) => {
    expect(brokenRules(code, filePath)).not.toContain(BOUNDARY);
  });

  it.each(['src/shared/a.js', 'src/features/orders/OrdersScreen.jsx'])(
    'rejects plain JavaScript in the app: %s',
    (filePath) => {
      expect(brokenRules('export const a = 1;\n', filePath)).toContain('no-restricted-syntax');
    },
  );

  it('cannot be switched off from inside a source file', () => {
    const code = '/* eslint-disable */\nexport const a: any = 1;\n';

    expect(brokenRules(code, 'src/shared/a.ts')).toContain('@typescript-eslint/no-explicit-any');
  });

  it('refuses any in tests too', () => {
    expect(brokenRules('export const a: any = 1;\n', 'tests/a.test.tsx')).toContain(
      '@typescript-eslint/no-explicit-any',
    );
  });
});
