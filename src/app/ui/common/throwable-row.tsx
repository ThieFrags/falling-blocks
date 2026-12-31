/** приём или предмет босса с описанием, картинка вращается */
import { useRef } from 'react';
import type { TrickKind } from '../../../domain/types';
import { describeTrick } from '../../../domain/content/bosses';
import { paintCanvas } from '../../canvas/pixi/page-canvas';
import { SPRITE_SIZE, drawSpin } from '../../canvas/items/voxels';
import { useSprite } from '../hooks/use-paint';
import { InfoRow } from './info-row';

// shift: сдвиг по обороту, чтобы предметы рядом не вращались одинаково
interface ThrowableRowProps {
  kind: TrickKind;
  shift: number;
  isTrick?: boolean; // приём на засечке, имя розовое
}

export function ThrowableRow({ kind, shift, isTrick }: ThrowableRowProps) {
  const { name, text, icon } = describeTrick(kind);
  const canvas = useRef<HTMLCanvasElement>(null);
  useSprite(time => {
    paintCanvas(canvas.current!, c =>
      drawSpin(c, icon, SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE, time / 2600 + shift),
    );
  });
  return (
    <InfoRow
      className={isTrick ? 'throwable trick' : 'throwable'}
      picture={<canvas width={SPRITE_SIZE} height={SPRITE_SIZE} ref={canvas} />}
      name={name}
      text={text}
    />
  );
}
