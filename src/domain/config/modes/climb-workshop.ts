/** мастерская и осколки: только «Подъём» */
// Сколько осколков дают комната, босс (и ещё за каждый этаж), легенда (на любом этаже поровну) и победа;
// stepShare: прибавка за каждую ступень. Полный забег на первой ступени даёт до 135, вся мастерская стоит 388.
export const SHARDS = { room: 2, boss: 5, bossPerFloor: 1, legend: 4, win: 20, stepShare: 0.15 };

// Покупки. prices: цена каждого уровня в осколках, остальное: что даёт один уровень.
// «с трёх рыб», «на одну больше» и «из четырёх» в описаниях поправить в content/climb
export const WORKSHOP_POWER = {
  heart: { prices: [20, 50], hearts: 1 },
  pouch: { prices: [8, 16, 28], resources: 6 },
  grip: { prices: [12, 24], landingMs: 100 },
  fed: { prices: [10], fish: 3 }, // столько рыб приносит кот вместо обычного числа
  deck: { prices: [15, 30], freeRerolls: 1 },
  plan: { prices: [25] },
  friend: { prices: [30], priceShare: 0.15 },
  start: { prices: [35] },
  slot: { prices: [40], relicSlots: 1 },
  fourth: { prices: [45], cards: 1 },
};
