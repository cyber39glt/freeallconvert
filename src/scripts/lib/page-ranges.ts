// Reads page selections such as "1-3, 5".

export type Selection = { pages: number[] } | { error: string };

/** Pages are returned in the order typed. A page listed twice is kept once. */
export function parsePageRanges(text: string, total: number): Selection {
  const parts = text.split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Enter the pages you want, such as 1-3, 5.' };
  const pages = new Set<number>();
  for (const part of parts) {
    const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part);
    if (!match) return { error: `"${part}" is not a page number or range. Use a form like 1-3, 5.` };
    const first = Number(match[1]);
    const last = match[2] === undefined ? first : Number(match[2]);
    if (first < 1 || last < 1) return { error: 'Page numbers start at 1.' };
    if (first > total || last > total) {
      return { error: `This PDF has ${total} page${total === 1 ? '' : 's'}, so "${part}" is out of range.` };
    }
    if (last < first) return { error: `"${part}" runs backwards. Write the lower page first.` };
    for (let page = first; page <= last; page += 1) pages.add(page);
  }
  return { pages: [...pages] };
}

/** A short, file-name-friendly description: [1,2,3,5] becomes "1-3_5". */
export function describePages(pages: number[]): string {
  const runs: string[] = [];
  for (let start = 0; start < pages.length; ) {
    let end = start;
    while (pages[end + 1] === pages[end]! + 1) end += 1;
    runs.push(end > start ? `${pages[start]}-${pages[end]}` : `${pages[start]}`);
    start = end + 1;
  }
  const text = runs.join('_');
  return text.length > 40 ? 'selection' : text;
}

/** Adds a turn to a rotation and keeps the result at 0, 90, 180 or 270. */
export const addRotation = (current: number, turn: number): number => (((current + turn) % 360) + 360) % 360;
