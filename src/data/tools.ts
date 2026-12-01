// One entry per tool page. The homepage, tool pages and sitemap are built from this list.

export type Category = 'Images' | 'PDF' | 'Word & Docs' | 'Video & Audio' | 'Finance & Calculators';
export const CATEGORIES: Category[] = ['Images', 'PDF', 'Word & Docs', 'Video & Audio', 'Finance & Calculators'];

export type ToolKind =
  | 'image'
  | 'merge-pdf'
  | 'images-to-pdf'
  | 'pdf-to-jpg'
  | 'word-to-pdf'
  | 'pdf-to-word'
  | 'compress-pdf'
  | 'resize-image'
  | 'passport'
  | 'heic'
  | 'salary'
  | 'edit-pdf'
  | 'split-pdf'
  | 'rotate-pdf'
  | 'protect-pdf'
  | 'media';

export interface Tool {
  slug: string;
  kind: ToolKind;
  category: Category;
  name: string;
  heading?: string; // A longer <h1>, when it differs from the short name.
  summary: string; // Shown on the card and under the page heading.
  keywords: string; // Extra words the homepage search matches.
  title: string;
  description: string;
  steps: [Step, Step, Step];
  faqs: [Faq, Faq, Faq, Faq];
  output?: 'image/jpeg' | 'image/png' | 'image/webp'; // Default image format.
  job?: 'mp3' | 'mp4';
  compress?: boolean;
  targetKb?: 100 | 200;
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
    category: 'Images',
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
    category: 'Images',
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
    category: 'Images',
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
    category: 'Images',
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
    category: 'Images',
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
    slug: 'resize-image-to-50kb',
    kind: 'resize-image',
    category: 'Images',
    name: 'Resize Image to 50KB',
    summary: 'Get JPG or PNG images under 20KB, 50KB or 100KB for upload forms.',
    keywords: 'reduce size kb 20kb 100kb signature upload form photo shrink',
    title: 'Resize Image to 50KB, 20KB or 100KB Online',
    description: 'Resize JPG and PNG images to 50KB or less, or choose 20KB or 100KB. Works in your browser, so your photos are never uploaded.',
    steps: [
      { title: 'Add your images', text: 'Drop one or more JPG or PNG files into the box.' },
      { title: 'Choose the size limit', text: '50KB is selected. You can switch to 20KB or 100KB.' },
      { title: 'Resize and download', text: 'Click Resize images, check the new size and dimensions, then download.' },
    ],
    faqs: [
      { question: 'Will the file be exactly 50KB?', answer: 'It will be at or under the limit, usually a little below it. Here 1KB means 1,000 bytes, so the file also passes forms that count 1KB as 1,024 bytes. If a form has a minimum size too, check that the result meets it.' },
      { question: 'Will the width and height change?', answer: 'Only if needed. The tool lowers JPG quality first, and makes the picture smaller only when quality alone is not enough. The new dimensions are shown. It never enlarges an image.' },
      { question: 'Why is my PNG saved as a JPG?', answer: 'JPG can usually reach a small file size with far less loss for photos. Transparent areas become white. Keep your original if you need transparency.' },
      { question: 'What if a form needs exact pixel dimensions?', answer: 'This tool does not set a fixed width and height. For 2 by 2 inch or 35 by 45 mm photos, use the Passport Photo Resizer.' },
    ],
  },
  {
    slug: 'passport-photo-resizer',
    kind: 'passport',
    category: 'Images',
    name: 'Passport Photo Resizer',
    summary: 'Crop a photo to 2×2 in or 35×45 mm and keep it under a file size limit.',
    keywords: 'passport visa id photo crop 2x2 35x45 600x600 dpi print',
    title: 'Passport Photo Resizer: 2x2 in and 35x45 mm',
    description: 'Crop a photo to 2x2 inches or 35x45 mm at 300 DPI, with an optional 20KB, 50KB or 100KB limit. Private and free in your browser.',
    steps: [
      { title: 'Add a photo', text: 'Drop a JPG or PNG picture of one person into the box.' },
      { title: 'Choose a size and position', text: 'Pick 2×2 in or 35×45 mm, then zoom and drag until the crop looks right. Add a file size limit if you need one.' },
      { title: 'Create and download', text: 'Click Create passport photo, check the result and download the JPG.' },
    ],
    faqs: [
      { question: 'What size is the finished photo?', answer: 'At 300 DPI, 2 by 2 inches is 600 by 600 pixels, and 35 by 45 mm is 413 by 531 pixels. The print resolution is saved in the JPG. Print at actual size, not "fit to page".' },
      { question: 'Will my photo be accepted?', answer: 'The tool cannot promise that. It sets the size only and does not check the background, head size, position, expression, lighting or age of the photo. Rules differ between countries and applications, so read the official ones.' },
      { question: 'Can it remove or change the background?', answer: 'No. Take your photo against the background your application requires.' },
      { question: 'Can I make it smaller than 20KB, 50KB or 100KB?', answer: 'Yes, choose one of those limits. The pixel size stays the same and only the JPG quality is lowered. If the photo cannot fit, the tool tells you. Check that the result is still sharp.' },
    ],
  },
  {
    slug: 'heic-to-jpg',
    kind: 'heic',
    category: 'Images',
    name: 'HEIC to JPG',
    summary: 'Convert iPhone HEIC photos to JPG or PNG without uploading them.',
    keywords: 'heic heif iphone apple ipad photo png convert',
    title: 'HEIC to JPG Converter: Free and Private',
    description: 'Convert Apple HEIC photos to JPG or PNG in your browser. Batch convert and download as a ZIP. Your photos are never uploaded.',
    steps: [
      { title: 'Add HEIC photos', text: 'Drop your .heic or .heif files into the box.' },
      { title: 'Choose JPG or PNG', text: 'JPG is smaller and works almost everywhere. For JPG, you can set the quality.' },
      { title: 'Convert and download', text: 'Click Convert photos, then download them one by one or as a ZIP.' },
    ],
    faqs: [
      { question: 'What is a HEIC file?', answer: 'HEIC is a photo format that many Apple devices use to save space. Some websites and programs cannot open it, so converting to JPG helps.' },
      { question: 'Why did a photo fail to convert?', answer: 'There are several kinds of HEIC file, and newer ones may not be readable by the converter in your browser. The file may also be damaged. You can try Safari on a recent Apple device, or export the photo as JPG from your phone.' },
      { question: 'Are Live Photos and extra images kept?', answer: 'You get one still picture for each file. Video, extra frames and depth data are not included.' },
      { question: 'Is location data kept?', answer: 'The converted file is a newly saved picture, so details such as GPS location and camera model are not copied. Your original HEIC file is not changed.' },
    ],
  },
  {
    slug: 'edit-pdf',
    kind: 'edit-pdf',
    category: 'PDF',
    name: "Edit PDF",
    heading: "Edit PDF Online Free — Add Text, Signatures & Highlights",
    summary: "Add text, sign, highlight and redact a PDF without uploading it.",
    keywords: "pdf editor annotate sign signature highlight redact black out fill form draw write",
    title: "Edit PDF Online Free: Add Text, Sign & Highlight",
    description: "Add text, draw a signature, highlight or redact a PDF in your browser. Free PDF editor with no uploads and no signup.",
    steps: [
      { title: "Open your PDF", text: "Drop a PDF into the box. Use the arrows to move between pages and the zoom buttons to get closer." },
      { title: "Make your changes", text: "Choose Add text, Draw / Sign, Highlight or Redact, then click or drag on the page. Undo removes the last change on that page." },
      { title: "Download and check", text: "Click Download PDF, then open the new file and check every page." },
    ],
    faqs: [
      { question: "Does redaction really remove the text?", answer: "Yes, in the downloaded file. When there is any redaction box, every page is turned into a flat image with the boxes painted in, and a new PDF is built from those images, so the original text and objects are not copied. You lose selectable text in the whole file. Anything you did not cover stays visible, including other copies of the same information, and the file name is not redacted. Check every page before sharing. Your original file is not changed." },
      { question: "Can I edit the text that is already in the PDF?", answer: "No. You can add new text on top of the page, draw and highlight, but not rewrite or delete existing text. A white or black mark drawn without the Redact tool does not remove what is under it." },
      { question: "Is a drawn signature legally valid?", answer: "It depends on the document and the law where you are. This tool adds a picture of your handwriting. It is not a certificate-based digital signature, so check what the recipient accepts. Editing a PDF that is already digitally signed breaks that signature." },
      { question: "Is my document uploaded?", answer: "No. The PDF is opened, edited and saved in your browser. The editor does not keep your work, so download it before you close the page." },
    ],
  },
  {
    slug: 'split-pdf',
    kind: 'split-pdf',
    category: 'PDF',
    name: "Split PDF",
    heading: "Split PDF Online Free — Extract Pages Instantly",
    summary: "Extract page ranges, or split a PDF into one file per page.",
    keywords: "split pdf extract pages separate cut range zip",
    title: "Split PDF Online Free: Extract Pages Instantly",
    description: "Extract page ranges like 1-3, 5 or split every page into separate PDFs in a ZIP. Works in your browser with no uploads.",
    steps: [
      { title: "Choose a PDF", text: "Drop a PDF into the box. The tool shows how many pages it has." },
      { title: "Pick pages or split all", text: "Type pages such as 1-3, 5, or choose to split every page into its own file." },
      { title: "Download", text: "Download one PDF with your chosen pages, or a ZIP of single pages." },
    ],
    faqs: [
      { question: "How do I write page ranges?", answer: "Separate items with commas. Use a number for one page and a hyphen for a range, such as 1-3, 5, 8-10. Pages are saved in the order you type them, and a page listed twice is included once." },
      { question: "Will the pages lose quality?", answer: "No. Pages are copied, not turned into images, so text and pictures are not recompressed." },
      { question: "Do links, bookmarks and forms still work?", answer: "Bookmarks are not copied. Links to other pages inside the document are removed. Web links are usually kept. The tool tries to turn filled-in form fields into fixed page content, and tells you if it cannot keep them. Digital signatures will no longer be valid." },
      { question: "Can I use this to remove sensitive information?", answer: "Do not rely on it. Pages can share hidden resources, so a smaller file may still contain data connected with pages you left out. To remove information from a page, use the Redact tool in Edit PDF and check the result." },
    ],
  },
  {
    slug: 'rotate-pdf',
    kind: 'rotate-pdf',
    category: 'PDF',
    name: "Rotate PDF",
    heading: "Rotate PDF Pages Online Free",
    summary: "Turn single pages or the whole PDF and save it the right way up.",
    keywords: "rotate pdf turn sideways upside down landscape portrait orientation",
    title: "Rotate PDF Pages Online Free and Save",
    description: "Rotate one page or every page 90° left, right or 180°, then download the fixed PDF. Free, private and done in your browser.",
    steps: [
      { title: "Add your PDF", text: "Drop a PDF into the box to see a preview of its pages." },
      { title: "Turn the pages", text: "Rotate pages one at a time, or use the All pages buttons." },
      { title: "Download the fixed PDF", text: "Click Download rotated PDF." },
    ],
    faqs: [
      { question: "Is the rotation saved permanently?", answer: "Yes. The new orientation is saved in the downloaded PDF, so it opens that way. Your original file is not changed." },
      { question: "Does rotating reduce quality?", answer: "No. The tool changes each page’s rotation setting. Pages are not turned into images or recompressed." },
      { question: "Can I rotate only some pages?", answer: "Yes. Use the buttons under each page. Pages you do not touch keep their current orientation." },
      { question: "Can I rotate a password-protected PDF?", answer: "No. Remove the password first. PDFs with encryption restrictions are not supported either." },
    ],
  },
  {
    slug: 'protect-pdf',
    kind: 'protect-pdf',
    category: 'PDF',
    name: "Protect PDF",
    heading: "Password Protect PDF Online Free — Encrypt Locally",
    summary: "Require a password to open your PDF, using AES-256 on your device.",
    keywords: "password protect pdf encrypt lock secure aes",
    title: "Password Protect PDF Online Free (AES-256)",
    description: "Add an open password to a PDF with AES-256 encryption, right in your browser. Your file and password are never uploaded.",
    steps: [
      { title: "Choose a PDF", text: "Drop the PDF you want to protect into the box." },
      { title: "Set a password", text: "Type a password of at least 6 characters twice. Longer is safer." },
      { title: "Protect and download", text: "Click Protect PDF, then download the encrypted copy." },
    ],
    faqs: [
      { question: "How strong is the protection?", answer: "The file is encrypted with AES-256, the encryption in the PDF 2.0 standard, using the open-source tool qpdf. In practice, safety depends on your password. A short or common one can be guessed by trying many passwords, so use a long one that you have not used elsewhere." },
      { question: "What if I forget the password?", answer: "This site cannot recover or reset it. Keep your original file, and save the password in a password manager or another safe place." },
      { question: "Is my PDF or password sent anywhere?", answer: "No. Encryption runs 100% on your device in your browser. The tool does not upload or store your file or password." },
      { question: "Will every PDF reader open it?", answer: "Current readers generally support AES-256, but some very old ones do not. Test the file with the app your recipient uses. The password controls opening the file; it does not stop someone who has opened it from copying or sharing the content." },
    ],
  },
  {
    slug: 'compress-pdf-to-100kb',
    kind: 'compress-pdf',
    category: 'PDF',
    targetKb: 100,
    name: 'Compress PDF to 100KB',
    summary: 'Shrink a PDF to 100KB or less for strict upload limits.',
    keywords: 'reduce pdf size 100kb smaller shrink upload form',
    title: 'Compress PDF to 100KB Online, No Upload',
    description: 'Compress a PDF to under 100KB in your browser. See clearly whether the target was reached. Free, private and no signup.',
    steps: [
      { title: 'Choose your PDF', text: 'Drop the PDF you want to shrink into the box.' },
      { title: 'Compress to 100KB', text: 'Click the button. The tool tries to keep the best quality that fits under 100KB.' },
      { title: 'Check and download', text: 'Download the result, open it and make sure every page is readable before you send it.' },
    ],
    faqs: [
      { question: 'Can every PDF be compressed to under 100KB?', answer: 'No. It depends mostly on the number of pages and what is on them. Short documents have the best chance. If the target cannot be reached, the tool says so and offers the smallest version it could make, if that is smaller than your file.' },
      { question: 'Will the text stay selectable?', answer: 'Only if a lossless re-save is enough to reach the target. Otherwise each page becomes an image. Text can no longer be selected, searched or read by most screen readers, and links, forms and signatures stop working.' },
      { question: 'How is 100KB measured?', answer: 'The result is at most 100,000 bytes. That passes forms that count 1KB as 1,000 bytes and forms that count it as 1,024 bytes.' },
      { question: 'The result looks blurry. What can I do?', answer: 'Fitting many pages into 100KB needs a low resolution. Remove pages you do not need, split the file, or use the 200KB tool if your form allows it.' },
    ],
  },
  {
    slug: 'compress-pdf-to-200kb',
    kind: 'compress-pdf',
    category: 'PDF',
    targetKb: 200,
    name: 'Compress PDF to 200KB',
    summary: 'Shrink a PDF to 200KB or less while keeping more detail.',
    keywords: 'reduce pdf size 200kb smaller shrink upload form',
    title: 'Compress PDF to 200KB Online, No Upload',
    description: 'Compress a PDF to under 200KB without uploading it. The tool picks the resolution and JPG quality for you, right in your browser.',
    steps: [
      { title: 'Choose your PDF', text: 'Drop the PDF you want to shrink into the box.' },
      { title: 'Compress to 200KB', text: 'Click the button. The tool tries to keep the best quality that fits under 200KB.' },
      { title: 'Check and download', text: 'Download the result, open it and make sure every page is readable before you send it.' },
    ],
    faqs: [
      { question: 'When should I choose 200KB instead of 100KB?', answer: 'Choose 200KB whenever your upload form allows it. The larger limit leaves room for a higher resolution or quality, which helps with small print and scanned pages.' },
      { question: 'How does the tool shrink my PDF?', answer: 'It first tries a lossless re-save. If that is not enough, it renders the pages as JPG images and tests several resolution and quality settings to find one that fits.' },
      { question: 'What if my PDF is already under 200KB?', answer: 'The tool tells you and leaves it alone, so you can use your original file without losing any quality.' },
      { question: 'Is there a page limit?', answer: 'Turning pages into images is limited to 60 pages. A document with many pages may not fit under 200KB at all.' },
    ],
  },
  {
    slug: 'merge-pdf',
    kind: 'merge-pdf',
    category: 'PDF',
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
    category: 'PDF',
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
    category: 'PDF',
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
    category: 'Word & Docs',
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
    category: 'Word & Docs',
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
    category: 'Video & Audio',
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
    category: 'Video & Audio',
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
  {
    slug: 'usd-to-ngn-remote-salary-calculator',
    kind: 'salary',
    category: 'Finance & Calculators',
    name: 'USD to NGN Remote Worker Salary & Tax Calculator',
    summary: 'See your remote pay in naira after fees, with an optional Nigerian tax estimate.',
    keywords: 'usd gbp eur naira ngn dollar pound euro paye income tax freelancer take-home pay exchange rate finance',
    title: 'USD to NGN Salary & Tax Calculator for Remote Work',
    description: 'Convert USD, GBP or EUR pay to naira, subtract transfer fees and estimate Nigerian income tax under the 2025 Tax Act. Free and private.',
    steps: [
      { title: 'Enter your income', text: 'Choose USD, GBP or EUR, pick monthly or annual, and type your pay.' },
      { title: 'Set your rate and fees', text: 'Enter the naira rate your provider offers and the total percentage it charges.' },
      { title: 'Review your take-home pay', text: 'See gross and net pay in naira. Switch on the tax estimate to see a band-by-band breakdown.' },
    ],
    faqs: [
      { question: 'How is the Nigerian income tax estimated?', answer: 'It follows the Nigeria Tax Act, 2025, which took effect on 1 January 2026. After eligible deductions, yearly income is taxed at 0% on the first ₦800,000, then 15% on the next ₦2.2 million, 18% on the next ₦9 million, 21% on the next ₦13 million, 23% on the next ₦25 million and 25% above ₦50 million. Rent relief is 20% of annual rent, up to ₦500,000.' },
      { question: 'Do remote workers in Nigeria pay tax on foreign income?', answer: 'The Act taxes the income of Nigerian tax residents wherever it arises, even if the money is not brought into Nigeria. Tax already paid in another country may qualify for a credit, which this calculator does not work out. PAYE is tax deducted by an employer. Freelancers and others without PAYE usually file a self-assessment. Ask the tax authority or a qualified adviser about your case.' },
      { question: 'Which exchange rate should I use?', answer: 'For take-home pay, use the rate your bank or payment provider will actually give you. This site does not fetch live rates. For tax purposes, the authority may use a different rate, so your real tax can differ from this estimate.' },
      { question: 'Does the calculator save or send my salary?', answer: 'No. The calculation runs in your browser. The calculator does not store the figures you type or send them to a server, and they are not added to the affiliate links.' },
    ],
  },
];

/** The "Related Tools" links on each page, most relevant first. */
export const RELATED: Record<string, string[]> = {
  'protect-pdf': ['edit-pdf', 'merge-pdf', 'split-pdf', 'compress-pdf-to-200kb'],
  'rotate-pdf': ['split-pdf', 'merge-pdf', 'edit-pdf', 'pdf-to-jpg'],
  'split-pdf': ['merge-pdf', 'rotate-pdf', 'edit-pdf', 'compress-pdf-to-200kb'],
  'edit-pdf': ['protect-pdf', 'split-pdf', 'rotate-pdf', 'merge-pdf'],
  // Handy for freelancers who also send invoices and documents.
  'usd-to-ngn-remote-salary-calculator': ['pdf-to-word', 'word-to-pdf', 'compress-pdf-to-200kb', 'merge-pdf'],
  'compress-pdf-to-200kb': ['compress-pdf-to-100kb', 'merge-pdf', 'images-to-pdf', 'pdf-to-word'],
  'compress-pdf-to-100kb': ['compress-pdf-to-200kb', 'merge-pdf', 'pdf-to-jpg', 'resize-image-to-50kb'],
  'heic-to-jpg': ['resize-image-to-50kb', 'passport-photo-resizer', 'image-converter', 'images-to-pdf'],
  'passport-photo-resizer': ['resize-image-to-50kb', 'heic-to-jpg', 'image-compressor', 'images-to-pdf'],
  'resize-image-to-50kb': ['passport-photo-resizer', 'image-compressor', 'heic-to-jpg', 'compress-pdf-to-100kb'],
  'image-compressor': ['resize-image-to-50kb', 'jpg-to-webp', 'image-converter', 'png-to-jpg'],
  'image-converter': ['image-compressor', 'webp-to-png', 'jpg-to-webp', 'png-to-jpg'],
  'webp-to-png': ['png-to-jpg', 'image-converter', 'image-compressor', 'jpg-to-webp'],
  'jpg-to-webp': ['image-compressor', 'webp-to-png', 'image-converter', 'heic-to-jpg'],
  'png-to-jpg': ['resize-image-to-50kb', 'image-compressor', 'webp-to-png', 'heic-to-jpg'],
  'merge-pdf': ['split-pdf', 'rotate-pdf', 'edit-pdf', 'compress-pdf-to-200kb'],
  'images-to-pdf': ['merge-pdf', 'compress-pdf-to-100kb', 'pdf-to-jpg', 'image-compressor'],
  'pdf-to-jpg': ['images-to-pdf', 'pdf-to-word', 'merge-pdf', 'image-compressor'],
  'word-to-pdf': ['pdf-to-word', 'compress-pdf-to-200kb', 'merge-pdf', 'images-to-pdf'],
  'pdf-to-word': ['word-to-pdf', 'pdf-to-jpg', 'merge-pdf', 'images-to-pdf'],
  'mp4-to-mp3': ['video-converter', 'image-converter', 'merge-pdf'],
  'video-converter': ['mp4-to-mp3', 'image-compressor', 'image-converter'],
};
