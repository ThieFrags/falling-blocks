/** что сейчас на странице, для стилей: экран, забег, бой, ритм, чистая классика */
import { useLayoutEffect } from 'react';
import { run } from '../../domain/state/state';
import { isBossFight } from '../../domain/rules/boss';
import { isPure } from '../../domain/rules/mode';
import { isRhythm } from '../../domain/rules/rhythm';
import { useGameState } from './hooks/use-game-state';
import { uiState } from './state';

// Размер поля и колонок считается на body, см. styles/tokens. Сам body React не рисует.
export function BodyState() {
  const screen = useGameState(() => uiState.screen);
  const isRun = useGameState(() => run.active);
  const isFight = useGameState(isBossFight);
  const isRhythmPack = useGameState(isRhythm);
  const isPureMode = useGameState(isPure);
  useLayoutEffect(() => {
    const { classList, dataset } = document.body;
    dataset.screen = screen ?? '';
    classList.toggle('run', isRun);
    classList.toggle('boss', isFight);
    classList.toggle('rhythm', isRhythmPack);
    classList.toggle('pure', isPureMode);
  }, [screen, isRun, isFight, isRhythmPack, isPureMode]);
  return null;
}
