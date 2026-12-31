/** какие маленькие холсты перерисовали: их картинку на видеокарте надо обновить */

const times = new WeakMap<HTMLCanvasElement, number>();

// Позвать после каждой новой отрисовки холста, который потом рисуют через drawImage.
// Спрайту, который рисуется один раз, это не нужно. Про новый размер холста кисть узнаёт сама.
export const markRepainted = (canvas: HTMLCanvasElement) => void times.set(canvas, paintedTimes(canvas) + 1);

export const paintedTimes = (canvas: HTMLCanvasElement) => times.get(canvas) ?? 0;
