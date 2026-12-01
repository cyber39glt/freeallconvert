// Line icons on a 24×24 grid, drawn in the Lucide style. "currentColor" lets
// them follow the text color. A faint fill gives tool icons their second tone.

const FILE = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>';
const tone = (shape: string) => `<g fill="currentColor" fill-opacity=".14" stroke="none">${shape}</g>`;

export const ICONS = {
  compress: tone('<rect x="9" y="9" width="6" height="6" rx="1"/>') + '<path d="M4 9h5V4"/><path d="M20 9h-5V4"/><path d="M4 15h5v5"/><path d="M20 15h-5v5"/>',
  swap: tone('<rect x="4" y="4" width="16" height="16" rx="3"/>') + '<path d="M7 9h11l-3-3"/><path d="M17 15H6l3 3"/>',
  image: tone('<path d="M5 19l5-6 3 3 2-2 4 5z"/>') + '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-4-4L6 21"/>',
  images: tone('<rect x="8" y="3" width="13" height="13" rx="2"/>') + '<rect x="8" y="3" width="13" height="13" rx="2"/><path d="M16 20a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V9a1 1 0 0 1 1-1"/><path d="m21 12-3-3-6 7"/>',
  merge: tone('<rect x="13" y="8" width="8" height="8" rx="1.5"/>') + '<rect x="13" y="8" width="8" height="8" rx="1.5"/><path d="M3 5h3a4 4 0 0 1 4 4v3h3"/><path d="M3 19h3a4 4 0 0 0 4-4v-3"/>',
  pages: tone('<rect x="8" y="7" width="12" height="14" rx="2"/>') + '<rect x="8" y="7" width="12" height="14" rx="2"/><path d="M4 17V5a2 2 0 0 1 2-2h9"/><path d="m11 17 2-3 2 2 2-2"/>',
  fileText: tone('<path d="M14 3v5h5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>') + FILE + '<path d="M9 13h6"/><path d="M9 17h4"/>',
  fileOutput: tone('<path d="M14 3v5h5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>') + FILE + '<path d="M12 11v6"/><path d="m9.500 14.500 2.500 2.500 2.500-2.500"/>',
  audio: tone('<circle cx="7" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>') + '<path d="M10 18V6l10-2v12"/><circle cx="7" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  video: tone('<rect x="3" y="6" width="13" height="12" rx="2"/>') + '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  file: FILE,
  crop: tone('<rect x="7" y="7" width="10" height="10"/>') + '<path d="M7 2v15h15"/><path d="M2 7h15v15"/>',
  idCard: tone('<rect x="4" y="3" width="16" height="18" rx="2"/>') + '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7.500 18a4.500 4.500 0 0 1 9 0"/>',
  calculator: tone('<rect x="7" y="6" width="10" height="4" rx="1"/>') + '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M7 6h10v4H7z"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  editPdf: tone('<path d="m14 14 5-5 2 2-5 5h-2z"/>') + '<path d="M12 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5"/><path d="m14 14 5-5 2 2-5 5h-2z"/>',
  split: tone('<rect x="3" y="4" width="7" height="16" rx="1.500"/>') + '<rect x="3" y="4" width="7" height="16" rx="1.500"/><rect x="14" y="4" width="7" height="16" rx="1.500"/>',
  shield: tone('<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/>') + '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  rotateLeft: '<path d="M3 4v6h6"/><path d="M3.500 10a9 9 0 1 1 .5 5"/>',
  rotateRight: '<path d="M21 4v6h-6"/><path d="M20.500 10a9 9 0 1 0-.5 5"/>',
  rotateHalf: '<path d="M7 4 3 8l4 4"/><path d="M3 8h11a6 6 0 0 1 0 12h-4"/>',
  hand: '<path d="M8 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v7V9a1.500 1.500 0 0 1 3 0v6a6 6 0 0 1-6 6h-1c-3 0-4-1-6-4l-2-3a1.600 1.600 0 0 1 2.600-1.800z"/>',
  type: '<path d="M5 7V5h14v2"/><path d="M12 5v14"/><path d="M9 19h6"/>',
  pen: '<path d="m4 20 1-5L16 4l4 4L9 19z"/><path d="m14 6 4 4"/>',
  highlighter: '<path d="m9 11-4 4v4h4l4-4"/><path d="m9 11 7-7 4 4-7 7z"/><path d="M14 20h7"/>',
  redact: '<rect x="3" y="8" width="18" height="8" rx="1" fill="currentColor"/>',
  undo: '<path d="M9 5 4 10l5 5"/><path d="M4 10h10a6 6 0 0 1 0 12h-2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
} as const;

export type IconName = keyof typeof ICONS;
