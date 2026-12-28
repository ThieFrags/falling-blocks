// Проверка архитектуры: импорты «вверх» по слоям, циклы и чтение чужих const при загрузке модуля.
// Числа не должны расти. Уменьшил: запусти с --save, чтобы записать новый потолок.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const LAYERS = ['config', 'data', 'core', 'engine', 'features', 'audio', 'fx', 'render', 'ui', 'input', 'app'];
const ROOT = 'src';
const BASELINE = 'tools/layers-baseline.json';

const files = fs
  .readdirSync(ROOT, { recursive: true })
  .map(f => f.split(path.sep).join('/'))
  .filter(f => /\.[jt]sx?$/.test(f) && !/\.(d|test)\.ts$/.test(f));
const known = new Set(files);
const layerOf = f => LAYERS.indexOf(f.split('/')[0]);

function resolve(from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.posix.join(path.posix.dirname(from), spec);
  return [base, ...['.ts', '.tsx', '.js', '/index.ts', '/index.js'].map(e => base + e)].find(f => known.has(f)) ?? null;
}

// импорты каждого модуля и его const/let верхнего уровня
const graph = {},
  constants = {},
  trees = {};
for (const file of files) {
  const tree = ts.createSourceFile(file, fs.readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true);
  trees[file] = tree;
  graph[file] = [];
  constants[file] = new Set();
  for (const st of tree.statements) {
    if (ts.isImportDeclaration(st) && !st.importClause?.isTypeOnly) {
      const target = resolve(file, st.moduleSpecifier.text);
      if (target) graph[file].push({ target, names: st.importClause?.namedBindings?.elements?.map(e => e.name.text) ?? [] });
    }
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) constants[file].add(d.name.getText());
  }
}

// группы модулей, замкнутые в цикл (Тарьян)
const cycles = [];
{
  const index = {},
    low = {},
    stack = [],
    onStack = new Set();
  let n = 0;
  const visit = v => {
    index[v] = low[v] = n++;
    stack.push(v);
    onStack.add(v);
    for (const { target: w } of graph[v]) {
      if (index[w] === undefined) {
        visit(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (onStack.has(w)) low[v] = Math.min(low[v], index[w]);
    }
    if (low[v] !== index[v]) return;
    const group = [];
    let w;
    do {
      w = stack.pop();
      onStack.delete(w);
      group.push(w);
    } while (w !== v);
    if (group.length > 1) cycles.push(group);
  };
  for (const f of files) if (index[f] === undefined) visit(f);
}

const upward = {};
for (const f of files)
  for (const { target } of graph[f])
    if (layerOf(f) >= 0 && layerOf(target) > layerOf(f)) {
      const key = `${f.split('/')[0]} → ${target.split('/')[0]}`;
      upward[key] = (upward[key] ?? 0) + 1;
    }

// const из того же цикла, прочитанная при загрузке, даёт «Cannot access before initialization»
const unsafe = [];
for (const file of files) {
  const group = cycles.find(c => c.includes(file));
  if (!group) continue;
  const risky = new Set(graph[file].filter(i => group.includes(i.target)).flatMap(i => i.names.filter(n => constants[i.target].has(n))));
  const walk = node => {
    if (ts.isFunctionLike(node) || ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    const property =
      (ts.isPropertyAccessExpression(node.parent ?? node) && node.parent.name === node) ||
      (ts.isPropertyAssignment(node.parent ?? node) && node.parent.name === node);
    if (ts.isIdentifier(node) && risky.has(node.text) && !property) unsafe.push(`${file}: ${node.text}`);
    ts.forEachChild(node, walk);
  };
  trees[file].statements.forEach(walk);
}

const result = {
  upward: Object.values(upward).reduce((a, b) => a + b, 0),
  inCycles: cycles.reduce((n, c) => n + c.length, 0),
};
console.log('Импорты вверх по слоям:', result.upward);
for (const [k, n] of Object.entries(upward).sort((a, b) => b[1] - a[1])) console.log(`  ${k}: ${n}`);
console.log('Модулей в циклах:', result.inCycles, `(группы: ${cycles.map(c => c.length).join(', ') || 'нет'})`);
if (unsafe.length) console.log('Читают const из своего цикла при загрузке:\n  ' + unsafe.join('\n  '));

if (process.argv.includes('--save')) fs.writeFileSync(BASELINE, JSON.stringify(result, null, 2) + '\n');
const limit = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
const worse = Object.keys(result).filter(k => result[k] > limit[k]);
if (worse.length) console.log('Стало хуже, чем было:', worse.map(k => `${k} ${limit[k]} → ${result[k]}`).join(', '));
process.exit(worse.length || unsafe.length ? 1 : 0);
