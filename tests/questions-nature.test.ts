// Вопросы «Природы»: четыре разных варианта, ни одного повтора, у каждого этажа рогалика свой запас.
import { describe, expect, it } from 'vitest';
import { RUN_QUIZ } from '../src/domain/config/modes/rogue-floors';
import { NATURE } from '../src/domain/content/questions/nature';
import { QUESTIONS_HARD } from '../src/domain/content/questions/questions-hard';
import { TOPICS } from '../src/domain/content/topics';

const all = Object.values(NATURE).flat();

describe('вопросы «Природы»', () => {
  it('тема берёт вопросы всех классов', () => {
    expect(TOPICS.nature.pool).toHaveLength(all.length);
  });

  it('у каждого вопроса четыре разных варианта без пустых и лишних пробелов', () => {
    const isGood = (question: string[]) =>
      question.length === 5 &&
      question.every(part => part && part === part.trim()) &&
      new Set(question.slice(1)).size === 4;
    expect(all.filter(question => !isGood(question))).toEqual([]);
  });

  it('вопросы не повторяются ни между классами, ни с «Хардкором»', () => {
    const texts = [...all, ...QUESTIONS_HARD].map(([text]) => text.toLowerCase());
    expect(texts.filter((text, i) => texts.indexOf(text) !== i)).toEqual([]);
  });

  it('в рогалике классы идут от младших к старшим', () => {
    expect(RUN_QUIZ.flatMap(floor => floor.grades ?? [])).toEqual([
      'grades5to6',
      'grades5to6',
      'grade7',
      'grades8to9',
    ]);
  });
});
