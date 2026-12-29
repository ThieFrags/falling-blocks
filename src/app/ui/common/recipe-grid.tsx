/** сетка 3×3 только для просмотра; клетка «?» это спрятанный ингредиент */
import type { CraftCell } from '../../../domain/types';
import { IngredientIcon } from './picture';

export const RecipeGrid = ({ cells, isMini }: { cells: (CraftCell | '?')[]; isMini?: boolean }) => (
  <div className={isMini ? 'grid mini' : 'grid'}>
    {cells.map((cell, i) =>
      cell === '?' ? (
        <div className="slot lost" key={i}>
          ?
        </div>
      ) : (
        <div className="slot" key={i}>
          {cell && <IngredientIcon of={cell} />}
        </div>
      ),
    )}
  </div>
);
