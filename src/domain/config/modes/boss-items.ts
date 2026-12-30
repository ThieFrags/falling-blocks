/** что делает каждый предмет боссов: битва с боссом, рогалик, «Подъём» */
// durationMs: сколько действует пакость на время. Числа словами («три столбца», «две фигуры»)
// стоят в описаниях в content/bosses, их поправить вместе с числом.
export const BOSS_ITEMS = {
  ball: { columns: 4, minFreeRows: 3 }, // со скольких столбцов перекидывает; в почти полный не кидает
  cake: { columns: 3 }, // каждый кремовый блок склеивает ещё один соседний
  gift: { prankChance: 0.4 }, // пакость с фигурой, иначе случайный предмет
  coconut: { blocks: 2 },
  banana: { pieces: 2 },
  hive: { durationMs: 12000 },
  pineapple: { blocks: 3 },
  bongo: { durationMs: 8000, stepMs: 650 }, // раз в stepMs фигура дёргается вбок
  anchor: { blocks: 5 },
  puffer: { side: 2 }, // квадрат мусора side×side
  ink: { durationMs: 9000 },
  lamp: { durationMs: 9000 },
  vinyl: { durationMs: 8000 },
  mic: { durationMs: 8000, fallPause: 0.5 }, // множитель паузы падения
  bomb: { pieces: 6 }, // сколько фигур до взрыва
  lock: { durationMs: 14000 },
  fire: { holes: 5 },
};
