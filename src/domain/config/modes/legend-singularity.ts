/** Сингулярность: легендарный босс, пока только на стенде /bosses.html */
type StagePlan = ('inhale' | 'gulp' | 'spin')[];
interface SingularityConfig {
  stages: { order: 'circle' | 'random'; reverseEvery: number; plan: StagePlan; calmMoves: number }[];
  [field: string]: unknown;
}

export const SINGULARITY = {
  hp: 1800,
  field: { width: 20, height: 20 },
  core: { x: 7, y: 7, size: 6 },
  grownBy: 1, // на столько клеток ядро растёт в каждую сторону в последней стадии
  phases: [1, 0.75, 0.5, 0.25, 0.1], // доли здоровья, с которых начинаются стадии
  // Что делает босс в каждой стадии. Стороны входа: 'circle' по кругу, 'random' как попало.
  // plan: угрозы по очереди, calmMoves: фигур передышки между ними
  stages: [
    { order: 'circle', reverseEvery: 0, plan: [], calmMoves: 0 },
    { order: 'circle', reverseEvery: 7, plan: ['inhale'], calmMoves: 6 },
    { order: 'random', reverseEvery: 0, plan: ['gulp', 'gulp', 'inhale'], calmMoves: 5 },
    { order: 'random', reverseEvery: 0, plan: ['spin', 'gulp', 'spin'], calmMoves: 5 },
    { order: 'random', reverseEvery: 0, plan: ['inhale'], calmMoves: 3 },
  ],
  maxRepeats: 2, // случайная сторона подряд не чаще
  knownEntries: 3, // при случайных сторонах столько ближайших входов видно в «Дальше»
  restMoves: 4, // без новых угроз после оболочки и после смены стадии
  warnMoves: { threat: 2, grow: 4 }, // за сколько фигур босс предупреждает
  damage: { face: 12, eye: 25, shell: 120, choke: 24 },
  eye: { openMoves: 4, restMoves: 3 },
  charge: { marks: 3, max: 1 }, // разряженных граней на поворот входа и сколько поворотов хранится
  slideAfterFace: true, // столбики над разряженной гранью съезжают к ядру, иначе вход не освободится
  // Клеток, на которые остатки втягивает после взрыва оболочки. 0: всё висит на месте, как в заметке,
  // но тогда к ядру потом не подобраться
  pullAfterShell: 2,
  // сверх заметки: каждое правило можно выключить отдельно
  extras: {
    inhale: true, // «Вдох»: все блоки сдвигаются к ядру
    drift: true, // перед «Вдохом» летящую фигуру сносит к середине грани
    gulp: true, // «Глоток»: ядро съедает слой с одной грани
    flyBy: true, // фигуру, пролетевшую мимо, ядро всасывает; иначе она остаётся у дальнего края
  },
  inhaleCells: 1,
  // вслед за промахом на столько клеток дёргает к ядру всю постройку, 0 выключает. Это единственный способ
  // достать засыпанную дыру там, где «Вдоха» нет: без него бой в первой стадии может встать навсегда
  flyByPullCells: 1,
  driftPauseMs: 900, // раз в столько фигуру сносит на клетку
  heal: { flyBy: 20, gulpBlock: 4 }, // не выше порога текущей стадии; 0 выключает
  // Сколько бой ждёт картинку. Пары: подготовка и удар
  ms: {
    face: 380,
    eyeHit: 450,
    shellClosed: 700,
    shellBurst: 650,
    pull: 420,
    miss: 600,
    inhaleCharge: 600,
    inhale: 500,
    gulpCharge: 500,
    gulp: 600,
    choke: 800,
    spinCharge: 450,
    spin: 700,
    grow: 1600,
    phase: 1200,
    entryTurn: 300,
    rescue: 4000,
  },
} satisfies SingularityConfig;
