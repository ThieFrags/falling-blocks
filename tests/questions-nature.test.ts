// Вопросы «Природы»: четыре разных варианта, ни одного повтора.
import { describe, expect, it } from 'vitest';
import { NATURE } from '../src/domain/content/questions/nature';
import { QUESTIONS_HARD } from '../src/domain/content/questions/questions-hard';
import { TOPICS } from '../src/domain/content/topics';

describe('вопросы «Природы»', () => {
  it('тема берёт вопросы всех классов', () => {
    expect(TOPICS.nature.pool).toHaveLength(308);
  });

  it('у каждого вопроса четыре разных варианта без пустых и лишних пробелов', () => {
    const isGood = (question: string[]) =>
      question.length === 5 &&
      question.every(part => part && part === part.trim()) &&
      new Set(question.slice(1)).size === 4;
    expect(NATURE.filter(question => !isGood(question))).toEqual([]);
  });

  it('вопросы не повторяются ни между классами, ни с «Хардкором»', () => {
    const texts = [...NATURE, ...QUESTIONS_HARD].map(([text]) => text.toLowerCase());
    expect(texts.filter((text, i) => texts.indexOf(text) !== i)).toEqual([]);
  });
});
