// Вопросы про JavaScript: каждая запись это вопрос, верный ответ и три неверных.
import { describe, expect, it } from 'vitest';
import { QUESTIONS_JAVASCRIPT } from '../src/domain/content/questions/questions-javascript';

describe('вопросы JavaScript', () => {
  it.each(QUESTIONS_JAVASCRIPT.map(parts => [parts[0], parts] as const))(
    '%s: пять непустых частей, варианты разные, кавычки кода закрыты',
    (_, parts) => {
      expect(parts).toHaveLength(5);
      expect(parts.every(part => part.trim())).toBe(true);
      expect(new Set(parts.slice(1)).size).toBe(4);
      for (const part of parts) expect(part.split('`').length % 2).toBe(1);
    },
  );

  it('вопросы не повторяются', () => {
    const questions = QUESTIONS_JAVASCRIPT.map(([question]) => question);
    expect(new Set(questions).size).toBe(questions.length);
  });
});
