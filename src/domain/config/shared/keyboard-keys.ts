/** действия игрока и клавиши по умолчанию: все режимы */
export const ACTIONS = {
  left: 'Влево',
  right: 'Вправо',
  down: 'Мягкий сброс',
  drop: 'Сброс вниз',
  rot: 'Поворот по часовой',
  ccw: 'Поворот против часовой',
  half: 'Поворот на 180°',
  hold: 'Hold',
  tnt: 'Динамит',
  pick: 'Кирка',
  bucket: 'Ведро воды',
  cart: 'Вагонетка',
  magnet: 'Магнит',
  rewind: 'Часы',
  fish: 'Покормить кота',
  fury: 'Ярость (рогалик)',
  pause: 'Пауза',
  music: 'Музыка вкл/выкл',
};

export const DEFAULT_BINDS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  down: ['ArrowDown'],
  drop: ['Space'],
  rot: ['ArrowUp', 'KeyX'],
  ccw: ['KeyZ'],
  half: ['KeyA'],
  hold: ['KeyC', 'ShiftLeft'],
  tnt: ['Digit1'],
  pick: ['Digit2'],
  bucket: ['Digit3'],
  cart: ['Digit4'],
  magnet: ['Digit5'],
  rewind: ['Digit6'],
  fish: ['KeyE'],
  fury: ['KeyF'],
  pause: ['KeyP', 'Escape'],
  music: ['KeyM'],
};

// У легендарных боссов F, Q и E бывают заняты их приёмами: тогда ярость и рыба переезжают сюда
export const SPARE_BINDS: Partial<Record<keyof typeof ACTIONS, string[]>> = {
  fury: ['KeyR'],
  fish: ['KeyT'],
};

export const KEY_NAMES = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: 'Пробел',
  Escape: 'Esc',
  ShiftLeft: 'Левый Shift',
  ShiftRight: 'Правый Shift',
  ControlLeft: 'Левый Ctrl',
  ControlRight: 'Правый Ctrl',
};
