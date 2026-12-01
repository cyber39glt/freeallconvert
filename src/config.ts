// Change the site name here. It appears in the header, titles and structured data.
export const SITE_NAME = 'FreeAllConvert';
export const PRIVACY_BADGE = '100% Local File Processing — Your files never leave your browser';

export const REPO_URL = 'https://github.com/cyber39glt/freeallconvert';
export const AUTHOR_HANDLE = '@Cyber39glt';

export const SUPPORT_LINKS = [
  { label: 'Selar', url: 'https://selar.com/showlove/cyber39glt' },
  { label: 'Paystack', url: 'https://paystack.shop/pay/cyber39glt' },
];

// Open-source libraries, with the license each one declares. Shown on /privacy.
export const THIRD_PARTY = [
  { name: 'FFmpeg.wasm', use: 'video and audio conversion (JavaScript wrapper)', license: 'MIT', url: 'https://github.com/ffmpegwasm/ffmpeg.wasm', main: true },
  { name: 'FFmpeg engine (@ffmpeg/core)', use: 'the FFmpeg build that does the converting', license: 'GPL-2.0-or-later', url: 'https://github.com/ffmpegwasm/ffmpeg.wasm', main: false },
  { name: 'pdf-lib', use: 'merging and creating PDFs', license: 'MIT', url: 'https://github.com/Hopding/pdf-lib', main: true },
  { name: 'PDF.js', use: 'reading and displaying PDFs', license: 'Apache-2.0', url: 'https://github.com/mozilla/pdf.js', main: true },
  { name: 'Mammoth', use: 'reading Word files', license: 'BSD-2-Clause', url: 'https://github.com/mwilliamson/mammoth.js', main: true },
  { name: 'heic2any', use: 'converting HEIC photos (JavaScript wrapper)', license: 'MIT', url: 'https://github.com/alexcorvi/heic2any', main: false },
  { name: 'libheif', use: 'the HEIC decoder built into heic2any', license: 'LGPL-3.0', url: 'https://github.com/strukturag/libheif', main: false },
  { name: 'qpdf', use: 'password protection (AES-256 encryption)', license: 'Apache-2.0', url: 'https://github.com/qpdf/qpdf', main: false },
  { name: 'qpdf-wasm', use: 'the WebAssembly build of qpdf', license: 'ISC', url: 'https://github.com/neslinesli93/qpdf-wasm', main: false },
  { name: 'docx', use: 'creating Word files', license: 'MIT', url: 'https://github.com/dolanmiu/docx', main: false },
  { name: 'jsPDF', use: 'creating PDFs from Word files', license: 'MIT', url: 'https://github.com/parallax/jsPDF', main: false },
  { name: 'html2canvas', use: 'drawing document pages', license: 'MIT', url: 'https://github.com/niklasvh/html2canvas', main: false },
  { name: 'DOMPurify', use: 'cleaning document content', license: 'MPL-2.0 or Apache-2.0', url: 'https://github.com/cure53/DOMPurify', main: false },
  { name: 'JSZip', use: 'ZIP downloads', license: 'MIT or GPL-3.0-or-later', url: 'https://github.com/Stuk/jszip', main: false },
  { name: 'Astro', use: 'building the site', license: 'MIT', url: 'https://github.com/withastro/astro', main: false },
  { name: 'Inter', use: 'interface typeface', license: 'SIL Open Font License 1.1', url: 'https://github.com/rsms/inter', notice: '/font-licenses/inter.txt', main: false },
  { name: 'JetBrains Mono', use: 'typeface for file sizes and formats', license: 'SIL Open Font License 1.1', url: 'https://github.com/JetBrains/JetBrainsMono', notice: '/font-licenses/jetbrains-mono.txt', main: false },
  { name: 'Tailwind CSS', use: 'styling', license: 'MIT', url: 'https://github.com/tailwindlabs/tailwindcss', main: false },
];

// Referral links shown under the salary calculator. To change a link, edit "url".
// Only describe features here that the provider currently offers.
export const AFFILIATE_OFFERS = [
  {
    id: 'grey',
    name: 'Grey',
    url: 'https://greyapp.page.link/jixhVD5wH6mdykEY7',
    summary: 'Foreign currency accounts for getting paid from abroad.',
    facts: [['Account currencies', 'USD, GBP, EUR'], ['Naira', 'Conversion available'], ['Fees and rates', 'Check with Grey']],
    action: 'Visit Grey',
  },
  {
    id: 'raenest',
    name: 'Raenest (formerly Geegpay)',
    url: 'https://referral.raenest.com/WzbV/i?referral_code=ausn726346',
    summary: 'Accounts for receiving international payments.',
    facts: [['Account currencies', 'USD, GBP, EUR'], ['Naira', 'Conversion available'], ['Fees and rates', 'Check with Raenest']],
    action: 'Sign up with Raenest',
  },
];
