// Draws editor marks on a canvas. The screen preview and redacted exports use the
// same code, so what is shown is what is saved.
import { BASELINE, HIGHLIGHT, type Annotation } from './annotations.ts';

export const TEXT_FONT = 'Helvetica, Arial, sans-serif';

export function paint(context: CanvasRenderingContext2D, marks: Annotation[], scale: number): void {
  for (const mark of marks) {
    context.save();
    context.scale(scale, scale);
    if (mark.type === 'text') {
      context.font = `${mark.size}px ${TEXT_FONT}`;
      context.fillStyle = mark.color;
      context.textBaseline = 'alphabetic';
      context.fillText(mark.text, mark.x, mark.y + mark.size * BASELINE);
    } else if (mark.type === 'path') {
      context.strokeStyle = context.fillStyle = mark.color;
      context.lineWidth = mark.width;
      context.lineCap = context.lineJoin = 'round';
      context.beginPath();
      const [first, ...rest] = mark.points;
      if (!rest.length) {
        context.arc(first!.x, first!.y, mark.width / 2, 0, Math.PI * 2);
        context.fill();
      } else {
        context.moveTo(first!.x, first!.y);
        for (const point of rest) context.lineTo(point.x, point.y);
        context.stroke();
      }
    } else if (mark.type === 'highlight') {
      context.globalCompositeOperation = 'multiply';
      context.globalAlpha = HIGHLIGHT.opacity;
      context.fillStyle = HIGHLIGHT.color;
      context.fillRect(mark.x, mark.y, mark.width, mark.height);
    } else {
      // Redaction: solid black, widened by one device pixel so no edge shows through.
      const bleed = 1 / scale;
      context.fillStyle = '#000';
      context.fillRect(mark.x - bleed, mark.y - bleed, mark.width + 2 * bleed, mark.height + 2 * bleed);
    }
    context.restore();
  }
}
