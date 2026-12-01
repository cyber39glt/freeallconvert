// Presentation details for each tool: icon, format badge and the facts on its
// "Specs" card. Titles, descriptions and SEO text stay in tools.ts.
import type { IconName } from './icons';
import type { Category } from './tools';

export interface ToolUI {
  icon: IconName;
  tagline: string; // One short line on the homepage card.
  badge: [from: string, to: string];
  formats: string[]; // Accepted input formats, shown in the dropzone.
  output: string;
  limit: string;
}

const MEMORY = 'No fixed limit; depends on device memory';
const VIDEO = 'Under 2 GB; large files need more memory';
const IMAGES = ['JPG', 'PNG', 'WEBP'];

export const TOOL_UI: Record<string, ToolUI> = {
  'image-compressor': { icon: 'compress', tagline: 'Make images smaller.', badge: ['IMG', 'SMALLER'], formats: IMAGES, output: 'JPG or WEBP', limit: MEMORY },
  'image-converter': { icon: 'swap', tagline: 'Switch formats and strip EXIF data.', badge: ['IMG', 'IMG'], formats: IMAGES, output: 'JPG, PNG or WEBP', limit: MEMORY },
  'webp-to-png': { icon: 'image', tagline: 'Keeps transparent backgrounds.', badge: ['WEBP', 'PNG'], formats: IMAGES, output: 'PNG by default', limit: MEMORY },
  'jpg-to-webp': { icon: 'image', tagline: 'Lighter photos for the web.', badge: ['JPG', 'WEBP'], formats: IMAGES, output: 'WEBP by default', limit: MEMORY },
  'png-to-jpg': { icon: 'image', tagline: 'Compact JPGs from PNG files.', badge: ['PNG', 'JPG'], formats: IMAGES, output: 'JPG by default', limit: MEMORY },
  'resize-image-to-50kb': { icon: 'crop', tagline: 'Hit a 20, 50 or 100KB limit.', badge: ['IMG', '≤50KB'], formats: ['JPG', 'PNG'], output: 'JPG at or under 20, 50 or 100KB', limit: MEMORY },
  'passport-photo-resizer': { icon: 'idCard', tagline: '2×2 in and 35×45 mm photos.', badge: ['PHOTO', 'ID SIZE'], formats: ['JPG', 'PNG'], output: 'JPG at 300 DPI', limit: MEMORY },
  'heic-to-jpg': { icon: 'image', tagline: 'Open iPhone photos anywhere.', badge: ['HEIC', 'JPG'], formats: ['HEIC', 'HEIF'], output: 'JPG or PNG', limit: MEMORY },
  'compress-pdf-to-100kb': { icon: 'compress', tagline: 'For strict upload limits.', badge: ['PDF', '≤100KB'], formats: ['PDF'], output: 'PDF, targeting 100KB or less', limit: '60 pages if pages become images' },
  'compress-pdf-to-200kb': { icon: 'compress', tagline: 'More detail, still small.', badge: ['PDF', '≤200KB'], formats: ['PDF'], output: 'PDF, targeting 200KB or less', limit: '60 pages if pages become images' },
  'usd-to-ngn-remote-salary-calculator': { icon: 'calculator', tagline: 'Remote pay in naira, after fees.', badge: ['USD', 'NGN'], formats: [], output: 'Gross and net pay in naira', limit: 'Not applicable' },
  'edit-pdf': { icon: 'editPdf', tagline: 'Add text, sign and redact.', badge: ['PDF', 'EDIT'], formats: ['PDF'], output: 'Edited PDF', limit: 'Redaction: up to 100 pages' },
  'split-pdf': { icon: 'split', tagline: 'Extract or separate pages.', badge: ['PDF', 'PAGES'], formats: ['PDF'], output: 'PDF, or ZIP of PDFs', limit: 'Split every page: up to 300' },
  'rotate-pdf': { icon: 'rotateRight', tagline: 'Fix sideways pages.', badge: ['PDF', 'TURNED'], formats: ['PDF'], output: 'Rotated PDF', limit: MEMORY },
  'protect-pdf': { icon: 'shield', tagline: 'Add a password to open it.', badge: ['PDF', 'LOCKED'], formats: ['PDF'], output: 'AES-256 encrypted PDF', limit: MEMORY },
  'merge-pdf': { icon: 'merge', tagline: 'Combine PDFs in any order.', badge: ['PDF', 'PDF'], formats: ['PDF'], output: 'One PDF', limit: MEMORY },
  'images-to-pdf': { icon: 'images', tagline: 'One image per PDF page.', badge: ['JPG/PNG', 'PDF'], formats: ['JPG', 'PNG'], output: 'One PDF', limit: MEMORY },
  'pdf-to-jpg': { icon: 'pages', tagline: 'Save each page as an image.', badge: ['PDF', 'JPG'], formats: ['PDF'], output: 'One JPG per page', limit: MEMORY },
  'word-to-pdf': { icon: 'fileOutput', tagline: 'Preview, then save as PDF.', badge: ['DOCX', 'PDF'], formats: ['DOCX'], output: 'PDF', limit: 'Up to 50 MB and 200 pages' },
  'pdf-to-word': { icon: 'fileText', tagline: 'Editable text in a DOCX file.', badge: ['PDF', 'DOCX'], formats: ['PDF'], output: 'DOCX (text only)', limit: MEMORY },
  'mp4-to-mp3': { icon: 'audio', tagline: 'Extract audio from a video.', badge: ['MP4', 'MP3'], formats: ['MP4', 'MOV', 'WEBM'], output: 'MP3', limit: VIDEO },
  'video-converter': { icon: 'video', tagline: 'Turn videos into MP4 files.', badge: ['VIDEO', 'MP4'], formats: ['MOV', 'WEBM', 'MKV', 'AVI', 'MP4'], output: 'MP4 (H.264)', limit: VIDEO },
};

/** Filter keys used by the homepage pills and the header links. */
export const CATEGORY_UI: Record<Category, { key: string; pill: string; blurb: string }> = {
  Images: { key: 'images', pill: 'Images', blurb: 'Compress, resize, convert and strip photo metadata.' },
  PDF: { key: 'pdf', pill: 'PDF', blurb: 'Edit, split, rotate, protect, compress and merge PDFs.' },
  'Word & Docs': { key: 'docs', pill: 'Word & Docs', blurb: 'Move between Word documents and PDF.' },
  'Video & Audio': { key: 'media', pill: 'Video & Audio', blurb: 'Extract audio and convert video to MP4.' },
  'Finance & Calculators': { key: 'finance', pill: 'Finance', blurb: 'Work out what remote income is worth in naira.' },
};

export const NAV_GROUPS: { label: string; hash: string; categories: Category[] }[] = [
  { label: 'Images', hash: 'images', categories: ['Images'] },
  { label: 'PDF & Docs', hash: 'pdf', categories: ['PDF', 'Word & Docs'] },
  { label: 'Video & Audio', hash: 'media', categories: ['Video & Audio'] },
  { label: 'Finance', hash: 'finance', categories: ['Finance & Calculators'] },
];
