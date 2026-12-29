/** сколько ресурсов дают ряды и взрывы: все режимы с крафтом */
// Забег получает только часть, см. modes/rogue-resource-income; прибавки причмочек: modes/rogue-upgrades.
export const RESOURCE_INCOME = { perRow: 3, perColorBlast: 3, perLaser: 3 };

// Ресурсы выпадают из мешка, где каждого вида поровну: так палки, железо и порох не пропадают надолго.
export const RESOURCE_BAG_COPIES = 2;
