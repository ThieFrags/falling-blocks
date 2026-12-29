/** строка «картинка, название, описание» */
import type { ReactNode, Ref } from 'react';

interface InfoRowProps {
  picture: ReactNode;
  name: string;
  text: string;
  className?: string;
  title?: string;
  note?: ReactNode; // ещё строка под описанием
  children?: ReactNode; // справа от слов
  ref?: Ref<HTMLDivElement>;
}

export function InfoRow({ picture, name, text, className = '', title, note, children, ref }: InfoRowProps) {
  return (
    <div className={`info-row ${className}`} title={title} ref={ref}>
      {picture}
      <div>
        <b>{name}</b>
        <span>{text}</span>
        {note}
      </div>
      {children}
    </div>
  );
}
