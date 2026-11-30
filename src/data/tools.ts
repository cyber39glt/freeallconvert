// One entry per tool page. The homepage, tool pages and sitemap are built from this list.

export type Category = 'Image Tools' | 'PDF Tools' | 'Video/Audio Tools';
export const CATEGORIES: Category[] = ['Image Tools', 'PDF Tools', 'Video/Audio Tools'];

export type ToolKind =
  | 'image'
  | 'merge-pdf'
  | 'images-to-pdf'
  | 'pdf-to-jpg'
  | 'word-to-pdf'
  | 'pdf-to-word'
  | 'media';

export interface Tool {
  slug: string;
  kind: ToolKind;
  category: Category;
  name: string;
  summary: string; // Shown on the card and under the page heading.
  keywords: string; // Extra words the homepage search matches.
  title: string;
  description: string;
  steps: [Step, Step, Step];
  faqs: [Faq, Faq, Faq, Faq];
  output?: 'image/jpeg' | 'image/png' | 'image/webp'; // Default image format.
  job?: 'mp3' | 'mp4';
  compress?: boolean;
}

interface Step {
  title: string;
  text: string;
}
interface Faq {
  question: string;
  answer: string;
}

export const TOOLS: Tool[] = [
  {
    slug: 'image-compressor',
    kind: 'image',
    category: 'Image Tools',
    compress: true,
    name: 'Image Compressor',
    summary: 'Shrink JPG, PNG and WebP images with a quality slider and see how much you save.',
    keywords: 'compress reduce size smaller optimise optimize photo jpg png webp',
    title: 'Image Compressor: Reduce JPG, PNG & WebP Size',
    description: 'Compress JPG, PNG and WebP images in your browser. Adjust quality, compare file sizes and download all as a ZIP. Free, with no uploads.',
    steps: [
      { title: 'Add your images', text: 'Drop JPG, PNG or WebP files into the box. You can compress many at once.' },
      { title: 'Choose the quality', text: 'Lower quality makes smaller files. The default of 70% is a good starting point.' },
      { title: 'Compress and download', text: 'Click Compress, check the size change for each image, then download one or all as a ZIP.' },
    ],
    faqs: [
      { question: 'How does the compressor reduce file size?', answer: 'It saves the image again with stronger lossy compression. JPG files stay JPG and WebP files stay WebP. By default, PNG files are converted to WebP, which keeps transparency.' },
      { question: 'Why did a file get bigger?', answer: 'Some images are already compressed very well. The list shows when a new file is larger, so you can keep your original or try a lower quality.' },
      { question: 'Does compression reduce the width and height?', answer: 'No. The pixel dimensions stay the same. Only the file encoding changes.' },
      { question: 'Is photo metadata kept?', answer: 'No. EXIF data, such as GPS location and camera details, is left out of the new files. If you keep an original instead, its metadata is still in it.' },
    ],
  },
  {
    slug: 'image-converter',
    kind: 'image',
    category: 'Image Tools',
    output: 'image/jpeg',
    name: 'Image Converter',
    summary: 'Convert between JPG, PNG and WebP in batches, and strip EXIF photo metadata.',
    keywords: 'exif remover metadata gps compress photo jpeg picture batch',
    title: 'Free Image Converter & EXIF Remover (JPG, PNG, WebP)',
    description: 'Convert JPG, PNG and WebP images in batches and strip EXIF data such as GPS location. Runs in your browser with no uploads and no signup.',
    steps: [
      { title: 'Add your images', text: 'Drop JPG, PNG or WebP files into the box, or click it to browse. You can add many at once.' },
      { title: 'Pick a format and quality', text: 'Choose JPG, PNG or WebP. For JPG and WebP, set the quality from 10% to 100%.' },
      { title: 'Convert and download', text: 'Click Convert, then download images one at a time or all together as a ZIP file.' },
    ],
    faqs: [
      { question: 'How is EXIF data removed?', answer: 'Each image is redrawn on an HTML5 canvas and saved as a new file. Only the pixels are carried over, so EXIF details such as GPS location, camera model and capture time are left out. Any photo rotation is applied first, so pictures stay the right way up.' },
      { question: 'Can I remove metadata without changing the format?', answer: 'Yes. Choose the same format as your original. The image is still saved again, so a JPG or WebP file can change slightly in quality and size.' },
      { question: 'What happens to transparency and animation?', answer: 'PNG and WebP keep transparent areas. JPG does not support transparency, so those areas turn white. Animated images are saved as a single still frame.' },
      { question: 'Are my photos uploaded anywhere?', answer: 'No. Conversion happens on your own device, and the converter never sends your images to a server.' },
    ],
  },
  {
    slug: 'webp-to-png',
    kind: 'image',
    category: 'Image Tools',
    output: 'image/png',
    name: 'WebP to PNG',
    summary: 'Turn WebP images into widely supported PNG files and keep transparency.',
    keywords: 'webp png transparent image convert',
    title: 'WebP to PNG Converter: Free, Private, Batch',
    description: 'Change WebP images to PNG in your browser. Keeps transparency, handles many files at once and offers a ZIP download. No uploads.',
    steps: [
      { title: 'Choose WebP files', text: 'Drag your .webp images into the box or click to select them.' },
      { title: 'Keep PNG selected', text: 'PNG is already chosen as the output. It is lossless, so there is no quality setting to adjust.' },
      { title: 'Download your PNGs', text: 'Click Convert, then save each PNG or use Download All as ZIP.' },
    ],
    faqs: [
      { question: 'Will my PNG keep a transparent background?', answer: 'Yes. Transparent and partly transparent pixels in a WebP image are kept in the PNG.' },
      { question: 'Why is the PNG larger than the WebP?', answer: 'WebP usually compresses much better than PNG. PNG stores every pixel without further loss, so the file is often several times bigger.' },
      { question: 'Does converting to PNG improve image quality?', answer: 'No. It keeps the picture as it is. Detail lost when the WebP was first compressed cannot be restored.' },
      { question: 'Can I convert animated WebP files?', answer: 'Only one still frame is saved. Animation is not preserved.' },
    ],
  },
  {
    slug: 'jpg-to-webp',
    kind: 'image',
    category: 'Image Tools',
    output: 'image/webp',
    name: 'JPG to WebP',
    summary: 'Make photos lighter for the web by converting JPG to WebP.',
    keywords: 'jpeg jpg webp compress optimise optimize website speed',
    title: 'JPG to WebP Converter: Shrink Images for the Web',
    description: 'Convert JPG photos to WebP with an adjustable quality slider. Batch convert, strip EXIF data and download as ZIP, all inside your browser.',
    steps: [
      { title: 'Add JPG photos', text: 'Drop one or many .jpg or .jpeg files into the box.' },
      { title: 'Set the quality', text: 'Move the slider between 10% and 100%. Around 75–85% is a good place to start for websites.' },
      { title: 'Convert and save', text: 'Click Convert, compare the old and new sizes, then download your WebP files.' },
    ],
    faqs: [
      { question: 'How much smaller will my images be?', answer: 'It depends on the photo and the quality setting. WebP is often smaller than JPG at a similar visual quality, but not always, especially for JPGs that are already heavily compressed. The list shows both sizes so you can compare.' },
      { question: 'Which quality setting should I use?', answer: 'Start near 80%. Lower it for smaller files, or raise it if you notice blurry edges or blocky areas.' },
      { question: 'Why does my browser say it cannot create WebP files?', answer: 'Some browsers can open WebP but cannot create it. Try a current version of Chrome, Edge or Firefox.' },
      { question: 'Is location data kept in the WebP?', answer: 'No. EXIF metadata, including GPS location, is not copied to the new file.' },
    ],
  },
  {
    slug: 'png-to-jpg',
    kind: 'image',
    category: 'Image Tools',
    output: 'image/jpeg',
    name: 'PNG to JPG',
    summary: 'Convert PNG graphics and screenshots to compact JPG files.',
    keywords: 'png jpg jpeg screenshot convert reduce size',
    title: 'PNG to JPG Converter with Quality Control',
    description: 'Convert PNG to JPG for free with a quality slider and batch ZIP download. Transparent areas become white. Files stay on your device.',
    steps: [
      { title: 'Select PNG files', text: 'Drag PNG images into the box or browse for them.' },
      { title: 'Adjust JPG quality', text: 'Use the slider to balance file size against sharpness.' },
      { title: 'Convert and download', text: 'Click Convert, then download single JPGs or a ZIP of them all.' },
    ],
    faqs: [
      { question: 'What happens to transparent backgrounds?', answer: 'JPG cannot store transparency, so transparent areas are filled with white.' },
      { question: 'Will a JPG always be smaller than a PNG?', answer: 'Usually for photos. Simple graphics with flat colors can be smaller as PNG, so check the sizes shown after converting.' },
      { question: 'Why does text look fuzzy in the JPG?', answer: 'JPG compression softens sharp edges. Raise the quality, or keep the PNG for screenshots and diagrams that need crisp text.' },
      { question: 'Is there a limit on the number of files?', answer: 'The tool sets no limit. Very large images or big batches are limited by your device memory.' },
    ],
  },
  {
    slug: 'merge-pdf',
    kind: 'merge-pdf',
    category: 'PDF Tools',
    name: 'Merge PDF',
    summary: 'Combine several PDF files into one, in the order you choose.',
    keywords: 'combine join append pdf documents',
    title: 'Merge PDF Files Free, Without Uploading',
    description: 'Combine multiple PDFs into one document in your browser. Reorder files, then download the merged PDF. No uploads, signup or watermark.',
    steps: [
      { title: 'Add your PDFs', text: 'Drop two or more PDF files into the box.' },
      { title: 'Put them in order', text: 'Use the arrow buttons to move files up or down. Pages follow the order of the list.' },
      { title: 'Merge and download', text: 'Click Merge PDF. The combined file downloads automatically.' },
    ],
    faqs: [
      { question: 'Can I merge password-protected PDFs?', answer: 'No. Encrypted files are rejected. Remove the protection in an app that can open the file, then add it again.' },
      { question: 'Will the pages lose quality?', answer: 'Pages are copied into the new document rather than turned into pictures, so text and images are not recompressed.' },
      { question: 'Are bookmarks, forms and signatures kept?', answer: 'Not reliably. This tool copies pages. Bookmarks are not carried over, fillable forms may stop working, and digital signatures will no longer be valid.' },
      { question: 'Does the merged PDF have a watermark?', answer: 'No. Nothing is stamped onto your pages.' },
    ],
  },
  {
    slug: 'images-to-pdf',
    kind: 'images-to-pdf',
    category: 'PDF Tools',
    name: 'Images to PDF',
    summary: 'Turn JPG and PNG images into a single PDF, one image per page.',
    keywords: 'jpg to pdf png to pdf photo scan convert',
    title: 'Images to PDF: Free JPG & PNG to PDF Converter',
    description: 'Combine JPG and PNG images into one PDF. Choose A4, Letter or fit-to-image pages, reorder your pictures and download. Nothing is uploaded.',
    steps: [
      { title: 'Add images', text: 'Drop your JPG and PNG files into the box.' },
      { title: 'Arrange and set up pages', text: 'Reorder the images, then choose a page size and margin.' },
      { title: 'Create your PDF', text: 'Click Create PDF. Your document downloads automatically.' },
    ],
    faqs: [
      { question: 'Can I fit several images on one page?', answer: 'Not at the moment. Each image gets its own page.' },
      { question: 'Which page size should I choose?', answer: 'Use A4 or Letter for printing. Choose "Fit to image" to make each page match the shape of its picture. With A4 or Letter, wide images get a landscape page.' },
      { question: 'Will my phone photos appear sideways?', answer: 'The rotation saved by your camera is applied before each photo is added, so pictures should appear upright.' },
      { question: 'Is photo metadata copied into the PDF?', answer: 'No. Images are redrawn before they are added, which leaves out EXIF data such as GPS location. JPG images are saved again at 92% quality.' },
    ],
  },
  {
    slug: 'pdf-to-jpg',
    kind: 'pdf-to-jpg',
    category: 'PDF Tools',
    name: 'PDF to JPG',
    summary: 'Save every page of a PDF as a JPG image.',
    keywords: 'pdf to image picture extract pages jpeg',
    title: 'PDF to JPG Converter: Save Pages as Images',
    description: 'Render each PDF page as a JPG at 72, 144 or 216 DPI. Download single pages or a ZIP. Your PDF is processed only in your browser.',
    steps: [
      { title: 'Choose a PDF', text: 'Drop one PDF file into the box or click to browse.' },
      { title: 'Pick resolution and quality', text: 'Higher DPI gives sharper images and bigger files.' },
      { title: 'Render and download', text: 'Click Convert to JPG, then download pages one by one or as a ZIP.' },
    ],
    faqs: [
      { question: 'What resolution should I choose?', answer: '144 DPI suits most screens and sharing. Choose 216 DPI for small text or zooming in, and 72 DPI for small previews.' },
      { question: 'Does this extract the photos inside a PDF?', answer: 'No. It makes a picture of each whole page, including its text and graphics.' },
      { question: 'Can it open a password-protected PDF?', answer: 'No. Remove the password first, then add the file again.' },
      { question: 'Can I convert long documents?', answer: 'Yes, but each page uses memory. Very long or large-format files may be slow, and oversized pages are rendered at a lower resolution so your browser can handle them.' },
    ],
  },
  {
    slug: 'word-to-pdf',
    kind: 'word-to-pdf',
    category: 'PDF Tools',
    name: 'Word to PDF',
    summary: 'Preview a .docx file and save it as a PDF without uploading it.',
    keywords: 'docx doc to pdf word document convert',
    title: 'Word to PDF Converter: Free DOCX to PDF, No Upload',
    description: 'Convert .docx files to PDF in your browser. Preview the pages, pick A4 or Letter and download. Your document is never uploaded.',
    steps: [
      { title: 'Choose a .docx file', text: 'Drop your Word document into the box. A page preview appears automatically.' },
      { title: 'Check the preview', text: 'Pick A4 or US Letter and scroll through the pages.' },
      { title: 'Download the PDF', text: 'Click Download PDF to save the file to your device.' },
    ],
    faqs: [
      { question: 'Will the PDF look exactly like my Word document?', answer: 'No. This tool keeps the main content, such as headings, paragraphs, lists, tables and most pictures, in a simplified layout. Fonts, colors, text alignment, columns, headers, footers and page numbers are not reproduced, and page breaks can differ. For an exact copy, export to PDF from your word processor.' },
      { question: 'Can I select or search the text in the PDF?', answer: 'No. Each page is saved as an image. This displays the characters your browser can show, but the text cannot be selected, searched or read by most screen readers.' },
      { question: 'Does it support old .doc files?', answer: 'No. Only .docx works. Open the .doc file in a word processor and save it as .docx first.' },
      { question: 'Is my document uploaded?', answer: 'No. The file is read, previewed and turned into a PDF on your own device. Links are removed from the result, and the preview is blocked from loading anything from the internet.' },
    ],
  },
  {
    slug: 'pdf-to-word',
    kind: 'pdf-to-word',
    category: 'PDF Tools',
    name: 'PDF to Word',
    summary: 'Pull the text out of a PDF into an editable .docx file.',
    keywords: 'pdf to docx editable text extract word document',
    title: 'PDF to Word Converter: Editable DOCX, No Upload',
    description: 'Turn the text in a PDF into an editable Word .docx file inside your browser. Free and private, with no uploads or signup.',
    steps: [
      { title: 'Choose a PDF', text: 'Drop one PDF with selectable text into the box.' },
      { title: 'Convert it', text: 'Click Convert to Word. The text on every page is read on your device.' },
      { title: 'Open and edit', text: 'Open the downloaded .docx file in Word or another editor and tidy up the layout.' },
    ],
    faqs: [
      { question: 'What is kept in the Word file?', answer: 'The text, arranged into paragraphs, with likely headings and approximate font sizes. Each PDF page starts on a new page. Images, tables, columns, colors, fonts and the exact layout are not recreated.' },
      { question: 'Can it convert scanned PDFs?', answer: 'No. A scanned page is a picture and has no text to extract. That needs OCR (text recognition), which this tool does not include.' },
      { question: 'Why are some lines or columns in the wrong order?', answer: 'PDF files store text by position, not as paragraphs. The tool has to rebuild them, so complex layouts, tables and right-to-left text may need manual fixes.' },
      { question: 'Is the Word file editable?', answer: 'Yes. It is a .docx file containing ordinary text, not pictures of pages.' },
    ],
  },
  {
    slug: 'mp4-to-mp3',
    kind: 'media',
    category: 'Video/Audio Tools',
    job: 'mp3',
    name: 'MP4 to MP3',
    summary: 'Extract MP3 audio from MP4, MOV or WebM videos.',
    keywords: 'video to audio extract sound music mov webm',
    title: 'MP4 to MP3 Converter: Extract Audio in Your Browser',
    description: 'Extract MP3 audio from MP4, MOV and WebM videos with FFmpeg running on your own device. Choose 128, 192 or 320 kbps. No uploads.',
    steps: [
      { title: 'Choose a video', text: 'Drop an MP4, MOV or WebM file into the box.' },
      { title: 'Select the MP3 bitrate', text: 'Pick 128, 192 or 320 kbps.' },
      { title: 'Extract and download', text: 'Click Extract MP3 and watch the progress bar. Preview the audio, then save it.' },
    ],
    faqs: [
      { question: 'Why does the first conversion take longer?', answer: 'Your browser first downloads the FFmpeg converter, about 31 MB. It may be cached for later visits. Your video is not uploaded.' },
      { question: 'Which bitrate is best?', answer: '192 kbps is a good all-round choice. A higher bitrate makes a bigger file but cannot add quality that the original audio does not have.' },
      { question: 'Is there a file size limit?', answer: 'Files must be under 2 GB. Phones and older computers may run out of memory well before that.' },
      { question: 'What if my video has no sound?', answer: 'There is nothing to extract, and the tool tells you the file has no audio track.' },
    ],
  },
  {
    slug: 'video-converter',
    kind: 'media',
    category: 'Video/Audio Tools',
    job: 'mp4',
    name: 'Video Converter',
    summary: 'Convert MOV, WebM, MKV and other videos to MP4 on your device.',
    keywords: 'mov to mp4 webm to mp4 mkv avi video convert compress',
    title: 'Video Converter: Convert to MP4 in Your Browser',
    description: 'Convert MOV, WebM, MKV and more to H.264 MP4 locally with ffmpeg.wasm. Set quality and resolution. Your video never gets uploaded.',
    steps: [
      { title: 'Add your video', text: 'Drop a video such as MOV, WebM, MKV or AVI into the box.' },
      { title: 'Choose quality and size', text: 'Pick a quality level, and keep the original resolution or limit it to 720p or 480p.' },
      { title: 'Convert and download', text: 'Click Convert to MP4. Keep the tab open until the progress bar finishes, then save your video.' },
    ],
    faqs: [
      { question: 'Why is conversion slower than in a desktop app?', answer: 'FFmpeg runs inside your browser on a single processor thread, without hardware acceleration. Short clips work best, and choosing 720p or 480p speeds things up.' },
      { question: 'What format is the output?', answer: 'An MP4 file with H.264 video and, if the source has sound, AAC audio. This combination plays on most phones, browsers and video players.' },
      { question: 'How can I make the file smaller?', answer: 'Choose "Smaller file" quality or a lower resolution. Converting can sometimes make a file larger if the original was already very compressed.' },
      { question: 'What if the converter does not start?', answer: 'Update your browser and check your connection. Some strict privacy or lockdown modes block WebAssembly, which the converter needs.' },
    ],
  },
];

/** The "Related Tools" links on each page, most relevant first. */
export const RELATED: Record<string, string[]> = {
  'image-compressor': ['jpg-to-webp', 'image-converter', 'png-to-jpg', 'images-to-pdf'],
  'image-converter': ['image-compressor', 'webp-to-png', 'jpg-to-webp', 'png-to-jpg'],
  'webp-to-png': ['png-to-jpg', 'image-converter', 'image-compressor', 'jpg-to-webp'],
  'jpg-to-webp': ['image-compressor', 'webp-to-png', 'image-converter', 'png-to-jpg'],
  'png-to-jpg': ['image-compressor', 'webp-to-png', 'image-converter', 'images-to-pdf'],
  'merge-pdf': ['images-to-pdf', 'pdf-to-jpg', 'word-to-pdf', 'pdf-to-word'],
  'images-to-pdf': ['merge-pdf', 'pdf-to-jpg', 'word-to-pdf', 'image-compressor'],
  'pdf-to-jpg': ['images-to-pdf', 'pdf-to-word', 'merge-pdf', 'image-compressor'],
  'word-to-pdf': ['pdf-to-word', 'merge-pdf', 'images-to-pdf', 'pdf-to-jpg'],
  'pdf-to-word': ['word-to-pdf', 'pdf-to-jpg', 'merge-pdf', 'images-to-pdf'],
  'mp4-to-mp3': ['video-converter', 'image-converter', 'merge-pdf'],
  'video-converter': ['mp4-to-mp3', 'image-compressor', 'image-converter'],
};
