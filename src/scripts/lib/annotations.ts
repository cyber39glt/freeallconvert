// Marks added in the PDF editor. Positions are in PDF points on the page as it is
// shown on screen: the origin is the top left corner and y grows downwards.

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Annotation =
  | { type: 'text'; x: number; y: number; text: string; size: number; color: string }
  | { type: 'path'; points: Point[]; color: string; width: number }
  | ({ type: 'highlight' } & Box)
  | ({ type: 'redact' } & Box);

export const HIGHLIGHT = { color: '#ffe100', opacity: 0.45 };
/** Where the first line of text sits below the top of its box. */
export const BASELINE = 0.8;
/** A box smaller than this is treated as an accidental click. */
export const MIN_BOX = 3;

/** The box between two corners, kept inside the page. */
export function boxBetween(a: Point, b: Point, pageWidth: number, pageHeight: number): Box {
  const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
  const x1 = clamp(Math.min(a.x, b.x), pageWidth);
  const y1 = clamp(Math.min(a.y, b.y), pageHeight);
  return {
    x: x1,
    y: y1,
    width: clamp(Math.max(a.x, b.x), pageWidth) - x1,
    height: clamp(Math.max(a.y, b.y), pageHeight) - y1,
  };
}

export const isBigEnough = (box: Box): boolean => box.width >= MIN_BOX && box.height >= MIN_BOX;

export function hexToRgb(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return [0, 0, 0];
  return [parseInt(match[1]!, 16) / 255, parseInt(match[2]!, 16) / 255, parseInt(match[3]!, 16) / 255];
}

export const hasRedaction = (pages: Iterable<Annotation[]>): boolean =>
  [...pages].some((list) => list.some((mark) => mark.type === 'redact'));
