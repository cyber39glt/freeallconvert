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
  Images: { key: 'images', pill: 'Images', blurb: 'Compress, convert and strip photo metadata.' },
  PDF: { key: 'pdf', pill: 'PDF', blurb: 'Merge PDFs and move between pages and images.' },
  'Word & Docs': { key: 'docs', pill: 'Word & Docs', blurb: 'Move between Word documents and PDF.' },
  'Video & Audio': { key: 'media', pill: 'Video & Audio', blurb: 'Extract audio and convert video to MP4.' },
};

export const NAV_GROUPS: { label: string; hash: string; categories: Category[] }[] = [
  { label: 'Images', hash: 'images', categories: ['Images'] },
  { label: 'PDF & Docs', hash: 'pdf', categories: ['PDF', 'Word & Docs'] },
  { label: 'Video & Audio', hash: 'media', categories: ['Video & Audio'] },
];
