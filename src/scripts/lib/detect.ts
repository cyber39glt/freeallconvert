// Works out what kind of file was dropped on the homepage and which tools suit it.
// The first bytes are trusted over the file name, which can be wrong.

export type FileKind = 'jpg' | 'png' | 'webp' | 'heic' | 'pdf' | 'docx' | 'doc' | 'mp4' | 'mov' | 'webm' | 'video' | 'unknown';

export const KIND_LABELS: Record<FileKind, string> = {
  jpg: 'JPG image', png: 'PNG image', webp: 'WebP image', heic: 'HEIC photo', pdf: 'PDF document',
  docx: 'Word document', doc: 'Old Word document', mp4: 'MP4 video', mov: 'MOV video',
  webm: 'WebM video', video: 'Video', unknown: 'Unsupported file',
};

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];
const OTHER_VIDEO = ['mkv', 'avi', 'ogv', 'mpg', 'mpeg', '3gp', 'flv', 'wmv', 'ts'];

export function detectKind(name: string, type: string, head: Uint8Array): FileKind {
  const extension = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
  const ascii = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  const starts = (...bytes: number[]) => bytes.every((byte, index) => head[index] === byte);

  if (starts(0xff, 0xd8, 0xff)) return 'jpg';
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (ascii(0, 4) === 'RIFF') {
    if (ascii(8, 12) === 'WEBP') return 'webp';
    if (ascii(8, 12) === 'AVI ') return 'video';
  }
  if (ascii(0, 5) === '%PDF-') return 'pdf';
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (brand === 'avif' || brand === 'avis') return 'unknown';
    if (HEIC_BRANDS.includes(brand)) return 'heic';
    if (brand === 'qt  ') return 'mov';
    if (brand.startsWith('M4A')) return 'unknown'; // Audio only.
    if (brand.startsWith('3g')) return 'video';
    return extension === 'mov' ? 'mov' : 'mp4';
  }
  // WebM and MKV share a container format.
  if (starts(0x1a, 0x45, 0xdf, 0xa3)) return extension === 'webm' || type === 'video/webm' ? 'webm' : 'video';
  // A .docx file is a ZIP archive, so the name is needed to tell it apart.
  if (starts(0x50, 0x4b, 0x03, 0x04)) return extension === 'docx' ? 'docx' : 'unknown';
  if (starts(0xd0, 0xcf, 0x11, 0xe0) && extension === 'doc') return 'doc';
  if (extension === 'mov') return 'mov'; // Some older MOV files have no "ftyp" box.
  if (OTHER_VIDEO.includes(extension)) return 'video';
  return 'unknown';
}

export interface Suggestion {
  slug: string;
  label: string;
}

interface Action extends Suggestion {
  kinds: FileKind[];
  many: boolean; // Whether the tool accepts several files at once.
  minimum?: number;
}

const IMAGES: FileKind[] = ['jpg', 'png', 'webp'];
const BROWSER_VIDEO: FileKind[] = ['mp4', 'mov', 'webm'];

// Listed in the order the pills are shown.
const ACTIONS: Action[] = [
  { slug: 'heic-to-jpg', label: 'Convert to JPG or PNG', kinds: ['heic'], many: true },
  { slug: 'png-to-jpg', label: 'Convert to JPG', kinds: ['png'], many: true },
  { slug: 'webp-to-png', label: 'Convert to PNG', kinds: ['webp'], many: true },
  { slug: 'jpg-to-webp', label: 'Convert to WebP', kinds: ['jpg'], many: true },
  { slug: 'image-compressor', label: 'Compress image', kinds: IMAGES, many: true },
  { slug: 'resize-image-to-50kb', label: 'Resize to 20, 50 or 100KB', kinds: ['jpg', 'png'], many: true },
  { slug: 'passport-photo-resizer', label: 'Make passport photo', kinds: ['jpg', 'png'], many: false },
  { slug: 'images-to-pdf', label: 'Make a PDF', kinds: ['jpg', 'png'], many: true },
  { slug: 'image-converter', label: 'Other image formats', kinds: IMAGES, many: true },
  { slug: 'merge-pdf', label: 'Merge PDFs', kinds: ['pdf'], many: true, minimum: 2 },
  { slug: 'edit-pdf', label: 'Edit or sign', kinds: ['pdf'], many: false },
  { slug: 'split-pdf', label: 'Split pages', kinds: ['pdf'], many: false },
  { slug: 'rotate-pdf', label: 'Rotate pages', kinds: ['pdf'], many: false },
  { slug: 'protect-pdf', label: 'Add a password', kinds: ['pdf'], many: false },
  { slug: 'compress-pdf-to-100kb', label: 'Compress to 100KB', kinds: ['pdf'], many: false },
  { slug: 'compress-pdf-to-200kb', label: 'Compress to 200KB', kinds: ['pdf'], many: false },
  { slug: 'pdf-to-word', label: 'Convert to Word', kinds: ['pdf'], many: false },
  { slug: 'pdf-to-jpg', label: 'Save pages as JPG', kinds: ['pdf'], many: false },
  { slug: 'word-to-pdf', label: 'Convert to PDF', kinds: ['docx'], many: false },
  { slug: 'mp4-to-mp3', label: 'Extract MP3', kinds: BROWSER_VIDEO, many: false },
  { slug: 'video-converter', label: 'Convert to MP4', kinds: [...BROWSER_VIDEO, 'video'], many: false },
];

/** Tools that can take every one of the dropped files. */
export function suggestTools(kinds: FileKind[]): Suggestion[] {
  if (!kinds.length) return [];
  return ACTIONS.filter(
    (action) =>
      (action.many || kinds.length === 1) &&
      kinds.length >= (action.minimum ?? 1) &&
      kinds.every((kind) => action.kinds.includes(kind)),
  ).map(({ slug, label }) => ({ slug, label }));
}
