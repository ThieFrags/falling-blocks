/** размер поля и длина очереди: все режимы */
// Логика берёт размер отсюда, а холст (app/canvas) пока нарисован под 10×20: менять вместе с ним.
export const BOARD_COLUMNS = 10,
  BOARD_ROWS = 20;

// номера крайних клеток: столбцы считаем слева, ряды сверху, оба с нуля
export const LAST_COLUMN = BOARD_COLUMNS - 1,
  LAST_ROW = BOARD_ROWS - 1;

// здесь появляются динамит и кот
export const MIDDLE_COLUMN = 4;

// сколько фигур ждёт в «Дальше»; окошко и подпись к нему в app/ui/screens/game рассчитаны на пять
export const NEXT_PIECES = 5;
