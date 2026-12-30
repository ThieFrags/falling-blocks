/** сувениры: предметы крафта и кот, которые собирают за забег */
import type { SouvenirId } from '../../types';
import { shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { WORKSHOP_POWER } from '../../config/modes/climb-workshop';
import { CAT_FISH } from '../../config/modes/rogue-cat';
import { REWARD_CHOICE, START_SOUVENIRS } from '../../config/modes/rogue-rewards';
import { SOUVENIRS } from '../../content/cards';
import { cat, game, run } from '../../state/state';
import { workshop } from '../../rules/climb';
import { resetCat } from '../field/cat';
import { banner } from '../run/rooms';
import { openChoice } from './choice';

const missing = (from: readonly SouvenirId[]) => shuffle(from.filter(id => !run.souvenirs.includes(id)));

export function takeSouvenir(id: SouvenirId) {
  run.souvenirs.push(id);
  if (id !== 'cat') return;
  resetCat();
  // ряды, собранные до кота, рыбу не приносят
  Object.assign(cat, {
    fish: workshop('fed') ? WORKSHOP_POWER.fed.fish : CAT_FISH.start,
    linesAt: game.lines,
  });
}

// проиграл в UPGRADER
export function loseSouvenir(id: SouvenirId) {
  run.souvenirs = run.souvenirs.filter(s => s !== id);
  if (id === 'cat') resetCat();
}

// в начале забега один случайный из основных, со «Старым чертежом» ещё один любой
export function giveStartSouvenirs(next: () => void) {
  takeSouvenir(missing(START_SOUVENIRS)[0]);
  if (workshop('plan')) takeSouvenir(missing(keys(SOUVENIRS))[0]);
  const got = run.souvenirs.map(id => SOUVENIRS[id]);
  banner(
    got.length > 1 ? 'ТВОИ СУВЕНИРЫ' : 'ТВОЙ СУВЕНИР',
    got.length > 1 ? got.map(({ name }) => name).join(' и ') : `${got[0].name}. ${got[0].text}`,
    next,
  );
}

// за босса: один на выбор; всё уже собрано, идём дальше
export function offerSouvenirs(title: string, next: () => void) {
  const options = missing(keys(SOUVENIRS)).slice(0, REWARD_CHOICE.souvenirs);
  if (!options.length) {
    next();
    return;
  }
  openChoice({
    title,
    text: 'Останется с тобой до конца забега',
    options: options.map(id => ({
      ...SOUVENIRS[id],
      kind: 'Сувенир',
      rare: true,
      pick() {
        takeSouvenir(id);
        next();
      },
    })),
  });
}
