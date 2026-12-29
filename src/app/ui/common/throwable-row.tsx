/** предмет босса с описанием, картинка вращается */
import { useRef } from 'react';
import type { ThrowKind } from '../../../domain/types';
import { THROWABLES } from '../../../domain/content/bosses';
import { SPRITE_SIZE, drawSpin } from '../../canvas/items/voxels';
import { useSprite } from '../hooks/use-paint';
import { InfoRow } from './info-row';

// shift: сдвиг по обороту, чтобы предметы рядом не вращались одинаково
export function ThrowableRow({ kind, shift }: { kind: ThrowKind; shift: number }) {
  const { name, text } = THROWABLES[kind];
  const canvas = useRef<HTMLCanvasElement>(null);
  useSprite(time => {
    const c = canvas.current!.getContext('2d')!;
    c.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    drawSpin(c, kind, SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE, time / 2600 + shift);
  });
  return (
    <InfoRow
      className="throwable"
      picture={<canvas width={SPRITE_SIZE} height={SPRITE_SIZE} ref={canvas} />}
      name={name}
      text={text}
    />
  );
}
