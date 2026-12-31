/** страница обучения и всё общее для них: кисти рисунка и строка с картинкой */
import type { ReactNode } from 'react';
import { drawBlock } from '../../../canvas/field/block';
import type { Brush } from '../../../canvas/pixi/brush';
import { DISPLAY_FONT } from '../../../common/fonts';
import { InfoRow } from '../../common/info-row';
import { Picture } from '../../common/picture';
import type { Pictured } from '../../common/picture';

export interface GuidePage {
  title: string;
  draw?: (c: Brush) => void; // рисунок сверху
  text: () => string[]; // пункты: коротко и не больше пяти
  rows?: () => ReactNode; // строки с картинками под ними
}

// кисти для рисунков, поле 280×100
export function art(c: Brush) {
  const block = (x: number, y: number, color: string) => drawBlock(c, x, y, color, 20);
  const many = (cells: number[][], color: string) => cells.forEach(([x, y]) => block(x, y, color));
  const say = (text: string, x: number, y: number, size = 16, color = '#e8ecff') => {
    c.fillStyle = color;
    c.font = `700 ${size}px ${DISPLAY_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y);
  };
  return { block, many, say };
}

export const Row = ({ of, name, text }: { of: Pictured; name: string; text: string }) => (
  <InfoRow picture={<Picture of={of} />} name={name} text={text} />
);
