// A PDF stores pieces of text at positions on a page, not paragraphs. These pure
// functions rebuild lines and paragraphs from those positions.

export interface TextPiece {
  text: string;
  x: number; // Left edge, in PDF points.
  y: number; // Baseline. Larger values are higher on the page.
  width: number;
  size: number; // Font size.
  rtl?: boolean;
}

export interface Line {
  text: string;
  x: number;
  y: number;
  right: number;
  size: number;
  rtl: boolean;
}

export interface Paragraph {
  text: string;
  size: number;
  rtl: boolean;
}

// Chinese and Japanese text is written without spaces between words.
const NO_SPACE_SCRIPT = /[　-ヿ㐀-䶿一-鿿豈-﫿＀-｠]/;
const LIST_MARKER = /^(?:[•●▪◦‣■]|[-–*]\s|\(?\d{1,3}[.)]\s|\(?[a-zA-Z][.)]\s)/;

/** Removes characters that are not allowed in XML. Word cannot open a file that has them. */
export function cleanText(text: string): string {
  return text.replace(
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g,
    '',
  );
}

function joinPieces(pieces: TextPiece[], rtl: boolean): string {
  const ordered = pieces.slice().sort((a, b) => (rtl ? b.x - a.x : a.x - b.x));
  let text = '';
  let previous: TextPiece | undefined;
  for (const piece of ordered) {
    if (previous) {
      const gap = rtl ? previous.x - (piece.x + piece.width) : piece.x - (previous.x + previous.width);
      // A very wide gap is usually a column or table cell, so keep it visible as a tab.
      if (gap > piece.size * 2) text = `${text.trimEnd()}\t`;
      else if (gap > piece.size * 0.15 && !/\s$/.test(text) && !/^\s/.test(piece.text)) text += ' ';
    }
    text += piece.text;
    previous = piece;
  }
  return text.replace(/ {2,}/g, ' ').trim();
}

/** Groups pieces that share a baseline. The PDF's own order is kept between lines. */
export function buildLines(pieces: TextPiece[]): Line[] {
  const groups: TextPiece[][] = [];
  let current: TextPiece[] = [];
  for (const piece of pieces) {
    if (!piece.text.trim()) continue; // Spacing is worked out from positions.
    const anchor = current[0];
    if (anchor && Math.abs(piece.y - anchor.y) > Math.max(anchor.size, piece.size) * 0.5) {
      groups.push(current);
      current = [];
    }
    current.push(piece);
  }
  if (current.length) groups.push(current);

  return groups.map((group) => {
    const rtl = group.filter((p) => p.rtl).length > group.length / 2;
    const main = group.reduce((a, b) => (b.text.length > a.text.length ? b : a));
    return {
      text: cleanText(joinPieces(group, rtl)),
      x: Math.min(...group.map((p) => p.x)),
      right: Math.max(...group.map((p) => p.x + p.width)),
      y: main.y,
      size: main.size,
      rtl,
    };
  }).filter((line) => line.text);
}

export function buildParagraphs(lines: Line[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const widest = Math.max(0, ...lines.map((line) => line.right - line.x));
  let previous: Line | undefined;

  for (const line of lines) {
    const current = paragraphs.at(-1);
    const drop = previous ? previous.y - line.y : 0;
    const startsNew =
      !previous ||
      !current ||
      drop <= 0 || // Moved back up the page, for example to a second column.
      drop > Math.max(previous.size, line.size) * 1.7 ||
      Math.abs(previous.size - line.size) > previous.size * 0.15 ||
      previous.rtl !== line.rtl ||
      LIST_MARKER.test(line.text) ||
      previous.right - previous.x < widest * 0.7; // A short line ends a paragraph.

    if (startsNew) {
      paragraphs.push({ text: line.text, size: line.size, rtl: line.rtl });
    } else {
      const last = current.text.at(-1)!;
      const glue =
        /\p{L}-$/u.test(current.text) || (NO_SPACE_SCRIPT.test(last) && NO_SPACE_SCRIPT.test(line.text[0]!))
          ? ''
          : ' ';
      current.text += glue + line.text;
    }
    previous = line;
  }
  return paragraphs;
}

/** The font size used for most of the text, which is treated as body text. */
export function bodySize(paragraphs: Paragraph[]): number {
  const weights = new Map<number, number>();
  for (const { size, text } of paragraphs) {
    const key = Math.round(size * 2) / 2;
    weights.set(key, (weights.get(key) ?? 0) + text.length);
  }
  return [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
}

export function headingLevel(paragraph: Paragraph, body: number): 1 | 2 | null {
  if (paragraph.text.length > 200) return null;
  if (paragraph.size >= body * 1.5) return 1;
  return paragraph.size >= body * 1.2 ? 2 : null;
}
