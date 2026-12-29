// Как дойти от меню до партии. Имена те же, что у снимков в snapshots.
import type { Page } from '@playwright/test';

interface Launch {
  mode: string;
  topic?: string;
}

export const LAUNCHES: Record<string, Launch> = {
  classic: { mode: 'classic' },
  nature: { mode: 'quiz', topic: 'nature' },
  craft: { mode: 'quiz', topic: 'craft' },
  javascript: { mode: 'quiz', topic: 'javascript' },
  hard: { mode: 'quiz', topic: 'hard' },
  rhythm: { mode: 'rhythm' },
  rhythmq: { mode: 'rhythm', topic: 'nature' },
  boss: { mode: 'boss' },
  rogue: { mode: 'rogue' },
  climb: { mode: 'climb' },
};

// открыть экран перед партией и выбрать тему; у классики и рогалика его нет, партия начнётся сразу
export async function openLaunch(page: Page, name: string) {
  const { mode, topic } = LAUNCHES[name];
  await page.click(`[data-mode=${mode}]`);
  await page.click('#play');
  if (mode === 'rhythm') await page.click(`label:has(#questions-${topic ? 'on' : 'off'})`);
  if (mode === 'rhythm' && topic) await page.click(`label:has(#topic-${topic})`);
  if (mode === 'quiz') await page.click(`[data-topic=${topic}]`);
}

// с экрана перед партией в саму партию
export async function pressStart(page: Page) {
  for (const start of ['#setupPlay', '#bossPlay', '#climbPlay'])
    if (await page.isVisible(start)) await page.click(start);
}

export async function launch(page: Page, name: string) {
  await openLaunch(page, name);
  await pressStart(page);
}
