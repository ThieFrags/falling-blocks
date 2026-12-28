/** выбор босса, сложности и вопросов */
import { el, $ } from '../core/utils';
import { BOSS_W, BOSS_H, drawBossSprite } from '../render/boss-sprites';
import { BOSS_ORDER, BOSSES, HARD_BOSS } from '../data/bosses';
import { setThemeColors, applyTheme } from './theme';
import { chipRow } from './components';
import { settings, boss, game } from '../core/state';
import { save, loadNumber, load } from '../core/storage';
import { DIFFICULTY_KEYS, DIFFICULTIES } from '../config/difficulty';
import { startGame, openMenu } from '../engine/game';
import { bossLevel, leaveBoss } from '../features/boss';
import { describeSpeed, difficulty } from '../features/difficulty';
import { throwableRow, renderBossPanel, spinRows } from './boss-panel';
import { PACKS } from '../data/packs';
import { clearShows } from '../fx/shows';
import { showScreen } from './screens';

// Экран перед боем: БОСС РАШ (в коде campaign) или отдельный босс, и с какими вопросами.
export const BOSS_QUIZ = [
  ['none', 'Без вопросов'],
  ['nature46', 'Природа 4–6'],
  ['nature7', 'Природа 7'],
  ['craft', 'Крафт'],
  ['hard', 'Хардкор'],
];

export function buildBossScreen() {
  const add = (mode, name, view) => {
    const card = el('button', 'boss-card');
    card.type = 'button';
    card.dataset.mode = mode;
    card.append(view, el('strong', '', name));
    card.onclick = () => selectBossMode(mode);
    $('bossCards').append(card);
    return card;
  };
  const crowd = el('canvas', 'crowd');
  crowd.width = BOSS_W * BOSS_ORDER.length;
  crowd.height = BOSS_H;
  add('campaign', 'БОСС РАШ: все семь подряд', crowd);
  for (const key of BOSS_ORDER) {
    const view = el('canvas');
    view.dataset.boss = key;
    setThemeColors(BOSSES[key].theme, add(key, BOSSES[key].name, view));
  }
  chipRow($('bossQuizList'), 'bossQuiz', BOSS_QUIZ, settings.bossQuiz, key => {
    settings.bossQuiz = key;
    save('boss-quiz', key);
  });
  const levels = DIFFICULTY_KEYS.map(key => [key, DIFFICULTIES[key].name]);
  chipRow($('bossLevelList'), 'bossLevel', levels, settings.bossLevel, key => {
    settings.bossLevel = key;
    save('boss-level', key);
    selectBossMode(boss.mode);
  });
  $('bossPlay').onclick = () => {
    boss.round = 0;
    startGame();
  };
  $('bossBack').onclick = openMenu;
}

export function selectBossMode(mode) {
  boss.mode = mode;
  save('boss-mode', mode);
  const single = BOSSES[mode];
  for (const card of $('bossCards').children) {
    card.setAttribute('aria-pressed', card.dataset.mode === mode);
    // победа помнит самую высокую пройденную сложность
    const won =
      card.dataset.mode === 'campaign'
        ? loadNumber('boss-campaign', 0)
        : settings.bossWins[card.dataset.mode] || 0;
    card.classList.toggle('won', won > 0);
    card.dataset.won = won ? '★ ' + DIFFICULTIES[DIFFICULTY_KEYS[won - 1]].name.toLowerCase() : '';
  }
  const hp = key => Math.round(BOSSES[key].hp * bossLevel().hp * (single ? HARD_BOSS.hp : 1));
  $('bossAboutText').textContent = single
    ? `Усиленный бой: ${hp(mode)} здоровья. Кидает чаще, чем в БОСС РАШ, и предметы падают быстрее.`
    : 'От Гада до Короля. Между боями поле очищается, ресурсы остаются. Проиграл: продолжаешь с того же босса.';
  $('bossSpeed').textContent = describeSpeed(difficulty());
  $('bossAboutItems').replaceChildren(...(single ? single.items.map(throwableRow) : []));
  $('bossAboutItems').hidden = !single;
  applyTheme(single ? single.theme : PACKS.boss.theme);
}

export function openBossScreen() {
  clearShows();
  game.state = 'idle';
  leaveBoss();
  renderBossPanel();
  showScreen('boss');
  const saved = load('boss-mode');
  selectBossMode(saved in BOSSES ? saved : 'campaign');
}

export function tickBossScreen(time) {
  const crowd = $('bossCards').querySelector('.crowd').getContext('2d');
  crowd.clearRect(0, 0, BOSS_W * BOSS_ORDER.length, BOSS_H);
  $('bossCards')
    .querySelectorAll('canvas[data-boss]')
    .forEach((canvas, i) => {
      drawBossSprite(canvas, canvas.dataset.boss, time + i * 420, boss.mode === canvas.dataset.boss);
      crowd.drawImage(canvas, i * BOSS_W, 0);
    });
  spinRows($('bossAboutItems'), time);
}
