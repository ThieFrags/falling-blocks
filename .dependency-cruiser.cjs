// Границы проекта. Запуск: npm run layers. Правила словами: ai-rules/architecture.md
const root = folder => `^src/${folder}/`;

// внутри domain и app папка импортирует только то, что стоит в списке раньше неё
const DOMAIN = [
  'common',
  'config',
  'arena',
  'content',
  'events',
  'ports',
  'state',
  'rules',
  'engine',
  'mechanics',
];
const APP = ['common', 'canvas', 'effects', 'ui', 'input', 'composition'];
const downward = (area, folders) =>
  folders.slice(0, -1).map((folder, i) => ({
    name: `${area}-${folder}-imports-only-lower`,
    severity: 'error',
    from: { path: root(`${area}/${folder}`) },
    to: { path: root(`${area}/(${folders.slice(i + 1).join('|')})`) },
  }));

module.exports = {
  forbidden: [
    {
      name: 'domain-is-independent',
      comment: 'Логика не знает об интерфейсе, звуке, хранилище и чужих пакетах. Наружу: события и порты.',
      severity: 'error',
      from: { path: root('domain') },
      to: { pathNot: root('domain') },
    },
    {
      name: 'infrastructure-does-not-import-app',
      severity: 'error',
      from: { path: root('infrastructure') },
      to: { path: ['^src/app/', '^src/main'] },
    },
    {
      name: 'only-composition-imports-infrastructure',
      comment: 'Остальной app получает звук через app/common/speaker и порт sound.',
      severity: 'error',
      from: { path: '^src/', pathNot: ['^src/infrastructure/', '^src/app/composition/'] },
      to: { path: root('infrastructure') },
    },
    {
      name: 'react-only-in-ui',
      comment: 'Поле, эффекты, ввод и цикл обходятся без React: он не должен работать на каждом кадре.',
      severity: 'error',
      from: { path: '^src/', pathNot: root('app/ui') },
      to: { path: 'node_modules/(@types/)?react' },
    },
    {
      name: 'game-does-not-import-lab',
      comment: 'Стенды для разработки пользуются игрой, а в саму игру не попадают.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^lab/' },
    },
    ...downward('domain', DOMAIN),
    ...downward('app', APP),
    {
      name: 'canvas-pictures-do-not-know-field',
      comment: 'Спрайты, предметы и пейзажи рисуют себя сами, а поле собирает их вместе.',
      severity: 'error',
      from: { path: '^src/app/canvas/(sprites|items|scenery)/' },
      to: { path: root('app/canvas/field') },
    },
    {
      name: 'no-circular',
      comment:
        'Круг из одних типов не мешает: types.ts выводит ключи из таблиц, а таблицы берут из него типы.',
      severity: 'error',
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ['type-only'] } },
    },
    {
      name: 'no-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.css$' },
  },
};
