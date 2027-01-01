/** сила причмочек, редких причмочек и трофеев: рогалик и «Подъём» */
// Названия, описания и число уровней: content/cards. Описания берут числа отсюда.

// Обычные причмочки. Список: сила первого, второго и третьего уровня; одно число: прибавка за каждый уровень.
// Доли: 0.35 это +35%
export const UPGRADES_POWER = {
  fuse: { resources: [0.25, 0.375, 0.5] },
  temper: { furyShare: [0.2, 0.4, 0.6] },
  prism: { fewerCells: 1 },
  paint: { powerShare: [0.2, 0.4, 0.6] },
  pockets: { resourcesPerRow: [0.125, 0.25, 0.375] },
  toolbox: { resources: 3 },
  heavy: { powerShare: [0.1, 0.15, 0.25] },
  rhythm: { emptyPieces: 1 },
  star: { chanceShare: [0.4, 0.7, 1] },
  feather: { fallPauseShare: 0.12 },
  broom: { rows: 1 },
  patience: { landingMs: 200 },
  discount: { priceShare: 0.2 },
  holey: { eatFromLevel: 2, eatEvery: 3 }, // «третий» в content/cards поправить вместе с числом
  echo: { damageShare: 1 },
  // прибавки к урону боссу складываются, а не умножаются
  kick: { damageShare: [1, 2] },
  finish: { damageShare: [0.2, 0.4], healthShare: 0.3 },
  grudge: { sharePerPiece: [0.05, 0.08], maxShare: 0.5 },
  snack: { resources: [2, 3] },
  breather: { ms: 5000, fallPause: 2 }, // «вдвое» в content/cards поправить вместе с числом
  // Про сувениры. cheaperBy: на сколько меньше того ресурса, который записан в DISCOUNTS в rules/perks;
  // урон за клетку добавляется сувенирам, у которых своего урона нет
  powder: { cheaperBy: 1 },
  wick: { damageShare: [0.4, 0.8] },
  handle: { cheaperBy: 1 },
  sharp: { damagePerCell: [1.5, 3] },
  tap: { cheaperBy: 1 },
  boil: { damagePerHole: [2, 4] },
  bottom: { moreHoles: 3 },
  fishing: { fewerRows: 1 },
  claws: { damagePerBlock: [3, 6] },
  grease: { cheaperBy: 1 },
  cargo: { damageShare: [0.5, 1] },
  fridge: { cheaperBy: 1 },
  spark: { damagePerBlock: [1, 2] },
  spring: { cheaperBy: 1 },
  dejavu: { damageShare: [0.3, 0.6] },
};

// Редкие причмочки. every: каждая какая по счёту.
// Числа словами («Каждый третий», «сразу три», «на две больше») поправить в content/cards.
export const RELICS_POWER = {
  shrapnel: { reachCells: 2 }, // взрыв в обе стороны от центра: 2 это 5×5
  forge: { every: 3 },
  stick: { every: 8 }, // «восьмая» и «четырнадцатая» в content/cards поправить вместе с числами
  gourmet: { blocks: 3 },
  tentacle: { every: 2 },
  friend: { every: 14 },
  sack: { slots: 2 },
  runup: { fromCombo: 4 },
  secondHand: { moreHolds: 1 }, // «дважды» в content/cards поправить вместе с числом
  drill: { reachCells: { x: 1, y: 2 } }, // в каждую сторону от центра: 3 в ширину и 5 в высоту
  train: { moreRows: 1 },
  poles: { colors: 2 }, // «два» в content/cards поправить вместе с числом
};

// Сплавы: добавка к двум редким внутри. Рецепты: content/fusions, «прибавляет 1» там поправить вместе с comboMoves.
// perBlock: урон за каждый оставшийся блок задетого цвета; damage: множитель урона радуги
export const FUSIONS_POWER = {
  paintBomb: { damagePerBlock: 0.8 },
  express: { comboMoves: 1 },
  neon: { damage: 1.5 },
  smith: { fish: 1 },
};

// трофеи боссов; «втрое» у барабана поправить в content/cards
export const TROPHIES_POWER = {
  tree: { everyRows: 8, resources: 4 },
  monkey: { comboFury: 3 }, // множитель ярости за комбо
  golem: { fallCells: 8 }, // с какой высоты сброс ломает мусор
  robot: { every: 12 },
};
