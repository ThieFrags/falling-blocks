/** «Настроить на слух» в настройках звука */
// Сначала объяснение и тишина, потом четыре щелчка только послушать, и лишь затем жмём сами.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { seconds } from '../../../domain/common/utils';
import { CALIBRATION } from '../../../domain/config/modes/rhythm-calibration';
import { speaker } from '../../common/speaker';
import type { Calibration as Clicks } from '../../common/speaker';

// сколько всё займёт, с точностью до секунды
const calibrationMs = () => {
  const { silenceSeconds, clickGapSeconds, listenClicks, tapClicks } = CALIBRATION;
  return Math.round(silenceSeconds + (listenClicks + tapClicks) * clickGapSeconds) * 1000;
};

type Step = 'closed' | 'intro' | 'ready' | 'listen' | 'tap' | 'failed';

const SCREENS: Record<Exclude<Step, 'closed'>, { title: string; text: string; button: string }> = {
  intro: {
    title: 'Как это работает',
    text: `Сначала прозвучат ${CALIBRATION.listenClicks} щелчка: просто слушай и лови ритм. Потом ещё ${CALIBRATION.tapClicks}: на каждый жми пробел или кнопку ниже. Смотреть никуда не надо, только слушать.`,
    button: 'Начать',
  },
  ready: { title: 'Приготовься', text: 'Сейчас начнутся щелчки', button: 'Пока слушай' },
  listen: { title: 'Слушай', text: 'Пока не жми, просто поймай ритм', button: 'Пока слушай' },
  tap: {
    title: 'Теперь жми!',
    text: 'Пробел или кнопка ниже на каждый щелчок. Esc отменяет',
    button: 'Жми сюда',
  },
  failed: {
    title: 'Не получилось',
    text: 'Нажатий мало или они вразнобой. Попробуй ещё раз: лови ритм на слух и не торопись',
    button: 'Ещё раз',
  },
};

// onFound: применить и сохранить найденную задержку
export function Calibration({ onFound }: { onFound: (delay: number) => void }) {
  const [step, setStep] = useState<Step>('closed');
  const [left, setLeft] = useState(0); // сколько щелчков ещё только слушать
  const [taps, setTaps] = useState(0);
  const [note, setNote] = useState(`Подберёт задержку сама, ${seconds(calibrationMs())}`);
  const clicks = useRef<Clicks | null>(null);

  const close = (text: string) => {
    setStep('closed');
    setNote(text);
  };

  const cancel = () => {
    clicks.current?.cancel();
    clicks.current = null;
    close('Настройка отменена');
  };

  const start = () => {
    clicks.current = speaker.calibrate(
      count => {
        setLeft(count);
        setStep(count ? 'listen' : 'tap');
      },
      delay => {
        clicks.current = null;
        if (delay === null) {
          setStep('failed');
          return;
        }
        onFound(delay);
        close(`Готово: ${delay} мс`);
      },
    );
    if (!clicks.current) {
      close('В этом браузере нет звука');
      return;
    }
    setTaps(0);
    setStep('ready');
  };

  // деление загорается от нажатия, а не от щелчка: иначе жали бы по картинке, а не на слух
  const tap = (at: number) => {
    if (clicks.current?.tap(at)) setTaps(count => count + 1);
  };

  const isRunning = step === 'ready' || step === 'listen' || step === 'tap';

  // пока идёт настройка, любая клавиша это нажатие в такт, а Esc отменяет
  useLayoutEffect(() => {
    if (!isRunning) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') cancel();
      else if (!e.repeat) tap(e.timeStamp);
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [isRunning]);

  // окно закрыли посреди настройки
  useEffect(() => () => clicks.current?.cancel(), []);

  if (step === 'closed')
    return (
      <div className="tune" id="tuneRow">
        <button className="btn small" id="tuneOpen" type="button" onClick={() => setStep('intro')}>
          Настроить на слух
        </button>
        <small id="tuneNote" role="status">
          {note}
        </small>
      </div>
    );

  const { title, text, button } = SCREENS[step];
  return (
    <div id="tunePanel">
      <b id="tuneTitle" role="status">
        {step === 'listen' ? `${title}: ${left}` : title}
      </b>
      <p id="tuneText">{text}</p>
      {step !== 'intro' && (
        <div id="tuneDots" aria-hidden="true">
          {Array.from({ length: CALIBRATION.tapClicks }, (_, i) => (
            <i key={i} className={i < taps ? 'on' : ''} />
          ))}
        </div>
      )}
      <div className="tune">
        <button
          className="btn primary small"
          id="tuneGo"
          type="button"
          autoFocus
          disabled={step === 'ready' || step === 'listen'}
          onPointerDown={e => tap(e.timeStamp)}
          onClick={() => {
            if (!clicks.current) start();
          }}
        >
          {button}
        </button>
        <button className="btn small" id="tuneCancel" type="button" onClick={cancel}>
          Отмена
        </button>
      </div>
    </div>
  );
}
