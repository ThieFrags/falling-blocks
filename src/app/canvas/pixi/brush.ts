/** кисть: чем рисуют все картинки игры */

// Ровно та часть холста, которая нужна игре. На странице кистью работает PixiJS (pixi-brush.ts),
// а мелкие спрайты и запасной режим без WebGL рисует сам холст: функции рисования разницы не видят.
export type Brush = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'translate'
  | 'rotate'
  | 'scale'
  | 'transform'
  | 'setTransform'
  | 'getTransform'
  | 'globalAlpha'
  | 'globalCompositeOperation'
  | 'imageSmoothingEnabled'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'setLineDash'
  | 'lineDashOffset'
  | 'clearRect'
  | 'fillRect'
  | 'strokeRect'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'arc'
  | 'ellipse'
  | 'rect'
  | 'roundRect'
  | 'quadraticCurveTo'
  | 'bezierCurveTo'
  | 'closePath'
  | 'fill'
  | 'stroke'
  | 'clip'
  | 'drawImage'
  | 'createLinearGradient'
  | 'createRadialGradient'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'fillText'
  | 'strokeText'
  | 'measureText'
>;

// Кисть страницы. На видеокарте умеет и то, чего холст не может
export interface PageBrush extends Brush {
  // сдвинуть всё, что уже нарисовано: shift получает точку холста и отвечает, на сколько её подвинуть
  bend?: (shift: (x: number, y: number) => [number, number]) => void;
}
