// Who may import whom:
//   app       -> shared, and features through their index
//   feature   -> shared, its own files, and other features through their index
//   shared    -> shared
// It resolves each import to a folder, so "../home/HomeScreen" is judged like "@/features/home/HomeScreen".
const path = require('node:path');

const src = path.resolve(__dirname, '../../src');

/** Where a file sits, e.g. { layer: 'features', feature: 'home', inner: 'HomeScreen' }. */
function place(file) {
  const [layer, ...rest] = path.relative(src, file).split(path.sep);
  if (layer !== 'features') return { layer };
  const [feature, ...inner] = rest;
  return { layer, feature, inner: inner.join('/') };
}

function resolveImport(specifier, fromFile) {
  if (specifier.startsWith('@/')) return path.join(src, specifier.slice(2));
  if (specifier.startsWith('.')) return path.resolve(path.dirname(fromFile), specifier);
  return null; // a package
}

function problem(from, to) {
  if (from.layer === 'shared' && to.layer !== 'shared')
    return 'Shared code may only use shared code.';
  if (to.layer === 'app' && from.layer !== 'app') return 'Nothing may import a route.';
  if (to.layer !== 'features' || to.feature === from.feature) return null;
  const isPublicEntry = to.inner === '' || to.inner === 'index';
  return isPublicEntry ? null : `Use '@/features/${to.feature}', not its inner files.`;
}

function create(context) {
  const fromFile = context.filename;
  if (!fromFile.startsWith(src + path.sep)) return {};

  function check(source) {
    if (typeof source?.value !== 'string') return;
    const target = resolveImport(source.value, fromFile);
    // Packages and helpers outside src (such as tests/support) have no layer to protect.
    if (!target?.startsWith(src + path.sep)) return;
    const message = problem(place(fromFile), place(target));
    if (message) context.report({ node: source, message });
  }

  return {
    ImportDeclaration: (node) => check(node.source),
    ExportAllDeclaration: (node) => check(node.source),
    ExportNamedDeclaration: (node) => check(node.source),
    ImportExpression: (node) => check(node.source),
    'CallExpression[callee.name="require"]': (node) => check(node.arguments[0]),
  };
}

module.exports = { rules: { boundaries: { meta: { type: 'problem', schema: [] }, create } } };
