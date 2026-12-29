/** пакости с фигурами: рогалик, «Подъём» и подарок Гада в битве */
// Как часто случаются в комнатах, с какого этажа и за сколько предупреждают.
// Ступень «Шутники» делает паузу короче и пускает пакости на первый этаж.
export const PRANK_TIMING = { fromFloor: 2, warningMs: 2000, minPauseMs: 30000, maxPauseMs: 50000 };

// pieces: на сколько фигур действует; слова «две» и «три» в описаниях поправить в content/pranks
export const PRANKS_POWER = {
  drunk: { pieces: 2, swayMs: 850, turnEvery: 3 }, // раз в swayMs шатается, каждый третий раз поворачивается
  giant: { pieces: 1, resources: 6 },
  jelly: { pieces: 3 },
};
