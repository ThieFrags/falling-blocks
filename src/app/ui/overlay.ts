/** окна поверх поля: пауза, проигрыш, победа, итоги забега */
import { RUN_FLOORS } from '../../domain/config/modes/rogue-floors';
import { boss, game, quiz, run } from '../../domain/state/state';
import { isBossFight } from '../../domain/rules/boss';
import { isBossRush } from '../../domain/rules/mode';
import { difficulty } from '../../domain/rules/difficulty';
import { flashScreen } from '../effects/shows/shows';
import { notifyUi } from './hooks/use-game-state';
import { uiState } from './state';
import type { Overlay } from './state';

const DEFEAT_FLASH = [0.85, 700] as const; // непрозрачность и мс

function show(overlay: Overlay) {
  uiState.overlay = overlay;
  notifyUi();
  if (overlay.tone === 'dead') flashScreen(...DEFEAT_FLASH); // одна красная вспышка
}

// строка итогов, только если пропуски были
const skipped = (): NonNullable<Overlay['result']> =>
  quiz.skipped ? [['Пропущено вопросов', quiz.skipped]] : [];

const score = () => game.score.toLocaleString('ru');

export const showPause = () => show({ title: 'Пауза', button: 'Продолжить', tone: 'pause' });

export function showGameOver(isRecord: boolean) {
  const isFight = isBossFight();
  show({
    title: isFight ? 'Босс победил' : 'Игра окончена',
    button: isBossRush() ? 'С первого босса' : 'Ещё раз',
    tone: 'dead',
    result: [
      ['Счёт', score()],
      ['Линии', game.lines],
      isFight ? ['У босса осталось', boss.hp] : ['Уровень', game.level],
      ...skipped(),
    ],
    isRecord,
  });
}

export const showVictory = (title: string) =>
  show({
    title,
    button: 'К выбору боссов',
    tone: 'won',
    result: [['Счёт', score()], ['Линии', game.lines], ...skipped()],
  });

export function showRunResult(isWon: boolean, isRecord: boolean) {
  const { climb, step, shards, floor, trophies, startedAt } = run;
  show({
    title: isWon ? 'Забег пройден!' : 'Забег окончен',
    button: climb ? 'В мастерскую' : 'Новый забег',
    tone: isWon ? 'won' : 'dead',
    result: [
      ...(climb
        ? ([
            ['Ступень', step],
            ['Осколков', '+' + shards],
          ] satisfies Overlay['result'])
        : ([['Сложность', difficulty().name]] satisfies Overlay['result'])),
      ['Счёт', score()],
      ['Этаж', `${floor} из ${RUN_FLOORS}`],
      ['Линии', game.lines],
      ['Боссов', trophies.length],
      ['Минут', Math.round((performance.now() - startedAt) / 60000)],
      ...skipped(),
    ],
    isRecord,
  });
}
