/** текст, в котором кусок в `обратных кавычках` это код */
import { Fragment } from 'react';

// Одна обёртка на весь текст: родители раскладывают детей через flex, и куски разъехались бы.
// Текст без кавычек остаётся как был.
export function CodeText({ text }: { text: string }) {
  if (!text.includes('`')) return text;
  const parts = text.split('`');
  return (
    <span className="code-text">
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const startsLine = parts[i - 1].endsWith('\n');
        return (
          <code key={i} className={startsLine ? 'code-lines' : undefined}>
            {part}
          </code>
        );
      })}
    </span>
  );
}
