/** цены предметов крафта: динамит, кирка и ведро везде, остальное в рогалике */
import type { Tool, ToolKey } from '../../types';

// предметы крафтера и их цена: S палка, I железо, Y порох
const tools = {
  tnt: { name: 'Динамит', pic: 'dynamite', cost: { Y: 3 } },
  pick: { name: 'Кирка', pic: 'pickaxe', color: 'l', cost: { I: 3, S: 2 } },
  bucket: { name: 'Ведро', pic: 'waterbucket', cost: { I: 3 } },
  // только в забеге, как сувениры
  cart: { name: 'Вагонетка', pic: 'cart', cost: { I: 3, Y: 2 }, runOnly: true },
  magnet: { name: 'Магнит', pic: 'magnet', cost: { I: 3 }, runOnly: true },
  rewind: { name: 'Часы', pic: 'clock', cost: { S: 3 }, runOnly: true },
} satisfies Record<string, Tool>;
export const TOOLS: Record<keyof typeof tools, Tool> = tools;
export const isToolKey = (key: string): key is ToolKey => key in TOOLS;
