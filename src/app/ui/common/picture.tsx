/** пиксельные картинки */
import { useLayoutEffect, useRef } from 'react';
import type { IconKey, IngredientKey, ThrowKind } from '../../../domain/types';
import { ITEMS } from '../../../domain/content/recipes';
import { paintIcon } from '../../canvas/sprites/icons';
import { paintItem } from '../../canvas/items/voxels';

// color заменяет букву m (материал инструмента)
export function PixelIcon({ name, color }: { name: IconKey; color?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => paintIcon(canvas.current!, name, color), [name, color]);
  return <canvas className="px" aria-hidden="true" ref={canvas} />;
}

// предмет крафта
export const IngredientIcon = ({ of }: { of: IngredientKey }) => <PixelIcon name={ITEMS[of][1] as IconKey} />;

export function ItemPicture({ kind }: { kind: ThrowKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => paintItem(canvas.current!, kind), [kind]);
  return <canvas className="px" aria-hidden="true" ref={canvas} />;
}

export type Pictured = { icon: IconKey; color?: string } | { spin: ThrowKind };

// картинка карточки, предмета или реликвии
export const Picture = ({ of }: { of: Pictured }) =>
  'spin' in of ? <ItemPicture kind={of.spin} /> : <PixelIcon name={of.icon} color={of.color ?? 'l'} />;
