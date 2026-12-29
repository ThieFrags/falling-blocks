/** холст поля: размер клетки и место на экране */
import { $ } from '../../common/dom';

export const CELL = 30; // логический размер клетки поля, сам холст вдвое плотнее

export const boardRect = () => $('board').getBoundingClientRect();
