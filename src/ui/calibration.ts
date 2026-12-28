/** «Настроить на слух» в настройках звука */
// Сначала объяснение и тишина, потом четыре щелчка только послушать, и лишь затем жмём сами.
import { CLICKS, LISTEN, startCalibration, type Calibration } from '../audio/calibration';
import { $, el } from '../core/utils';

const byId = (id: string) => $(id) as HTMLElement;

let current: Calibration | null = null;
let taps = 0;

// кнопка неактивна, пока щелчки надо только слушать
function setButton(text: string, ready = true) {
  const button = byId('tuneGo') as HTMLButtonElement;
  button.textContent = text;
  button.disabled = !ready;
}

function say(title: string, text: string) {
  byId('tuneTitle').textContent = title;
  byId('tuneText').textContent = text;
}

// объяснение: пока не нажали «Начать», ничего не звучит
function openIntro() {
  byId('tuneRow').hidden = true;
  byId('tunePanel').hidden = false;
  byId('tuneDots').hidden = true;
  setButton('Начать');
  say(
    'Как это работает',
    `Сначала прозвучат ${LISTEN} щелчка: просто слушай и лови ритм. Потом ещё ${CLICKS}: на каждый жми пробел или кнопку ниже. Смотреть никуда не надо, только слушать.`,
  );
  byId('tuneGo').focus();
}

function closePanel(note: string) {
  byId('tunePanel').hidden = true;
  byId('tuneRow').hidden = false;
  byId('tuneNote').textContent = note;
}

function finish() {
  current = null;
  removeEventListener('keydown', onKey, true);
}

function tap(at: number) {
  if (!current?.tap(at)) return;
  // точка загорается от нажатия, а не от щелчка: иначе жали бы по картинке, а не на слух
  byId('tuneDots').children[Math.min(taps++, CLICKS - 1)].classList.add('on');
}

// пока идёт настройка, любая клавиша это нажатие в такт, а Esc отменяет
function onKey(e: KeyboardEvent) {
  if (e.code === 'Tab') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.code === 'Escape') cancelCalibration();
  else if (!e.repeat) tap(e.timeStamp);
}

function start(apply: (delay: number) => void) {
  taps = 0;
  current = startCalibration(
    left => {
      if (left) say('Слушай: ' + left, 'Пока не жми, просто поймай ритм');
      else {
        say('Теперь жми!', 'Пробел или кнопка ниже на каждый щелчок. Esc отменяет');
        setButton('Жми сюда');
      }
    },
    delay => {
      finish();
      if (delay !== null) {
        apply(delay);
        closePanel(`Готово: ${delay} мс`);
        return;
      }
      say('Не получилось', 'Нажатий мало или они вразнобой. Попробуй ещё раз: лови ритм на слух и не торопись');
      setButton('Ещё раз');
    },
  );
  if (!current) {
    closePanel('В этом браузере нет звука');
    return;
  }
  addEventListener('keydown', onKey, true);
  byId('tuneDots').hidden = false;
  byId('tuneDots').replaceChildren(...Array.from({ length: CLICKS }, () => el('i')));
  setButton('Пока слушай', false);
  say('Приготовься', 'Сейчас начнутся щелчки');
}

export function cancelCalibration() {
  if (current) {
    current.cancel();
    finish();
  }
  if (!byId('tunePanel').hidden) closePanel('Настройка отменена');
}

// apply: применить и сохранить найденную задержку
export function initCalibration(apply: (delay: number) => void) {
  byId('tuneOpen').onclick = openIntro;
  byId('tuneCancel').onclick = cancelCalibration;
  byId('tuneGo').onpointerdown = e => {
    if (current) tap(e.timeStamp);
  };
  byId('tuneGo').onclick = () => {
    if (!current) start(apply);
  };
}
