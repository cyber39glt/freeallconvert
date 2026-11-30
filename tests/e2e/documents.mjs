// Word to PDF, PDF to Word and Image Compressor checks, used by converters.mjs.
import { writeFileSync } from 'node:fs';

export default async function ({ page, open, pick, file, download, statusText, check, makeImage, JSZip, require, jpg, noisy }) {
  const d = require('docx');
  const { PDFDocument, StandardFonts } = require('pdf-lib');
  const mammoth = require('mammoth');
  const para = (text, extra = {}) => new d.Paragraph({ text, ...extra });
  const png = await makeImage('image/png', 300, 150, false);
  const filler = 'The quick brown fox jumps over the lazy dog while the report keeps going. ';
  const rich = Buffer.from(await d.Packer.toBuffer(new d.Document({
    numbering: { config: [{ reference: 'n', levels: [{ level: 0, format: 'decimal', text: '%1.', alignment: 'left' }] }] },
    sections: [{ children: [
      para('Quarterly Report', { heading: d.HeadingLevel.HEADING_1 }),
      para('Unicode check: café, Ελληνικά, Привет, 你好, مرحبا'),
      new d.Paragraph({ children: [new d.ImageRun({ type: 'png', data: png, transformation: { width: 300, height: 150 } })] }),
      ...Array.from({ length: 30 }, (_, i) => para(`Paragraph ${i + 1}. ${filler.repeat(3)}`)),
      new d.Table({ width: { size: 100, type: d.WidthType.PERCENTAGE }, rows: Array.from({ length: 80 }, (_, i) =>
        new d.TableRow({ children: [new d.TableCell({ children: [para(`Row ${i + 1}`)] }), new d.TableCell({ children: [para(`Value ${i * 3}`)] })] })) }),
      ...Array.from({ length: 60 }, (_, i) => para(`List item ${i + 1}`, { numbering: { reference: 'n', level: 0 } })),
      new d.Paragraph({ children: [new d.PageBreak()] }),
      para('After the manual page break', { heading: d.HeadingLevel.HEADING_2 }),
    ] }],
  })));

  // ---- Word to PDF ----
  await open('word-to-pdf');
  await pick([file('report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', rich)]);
  await page.waitForSelector('[data-convert]:enabled', { timeout: 60000 });
  const layout = await page.evaluate(() => {
    const doc = document.querySelector('[data-preview-sizer] iframe').contentDocument;
    const pages = [...doc.querySelectorAll('.page')];
    const text = doc.body.textContent;
    return {
      count: pages.length,
      overflow: pages.filter((p) => p.querySelector('.content').getBoundingClientRect().height > p.clientHeight - 143).length,
      empty: pages.filter((p) => !p.textContent.trim() && !p.querySelector('img')).length,
      rows: doc.querySelectorAll('tr').length,
      items: doc.querySelectorAll('li').length,
      starts: [...doc.querySelectorAll('ol')].map((o) => `${o.start}:${o.children.length}`),
      unicode: ['café', 'Ελληνικά', 'Привет', '你好', 'مرحبا'].every((w) => text.includes(w)),
      lastPage: pages.at(-1).textContent,
    };
  });
  check(layout.count >= 4 && layout.overflow === 0 && layout.empty === 0, 'word-to-pdf: preview pages fit, none empty', JSON.stringify({ pages: layout.count, overflow: layout.overflow, empty: layout.empty }));
  check(layout.rows === 80 && layout.items === 60, 'word-to-pdf: no table rows or list items lost', `${layout.rows} rows, ${layout.items} items`);
  let next = 1;
  const continuous = layout.starts.every((v) => { const [start, n] = v.split(':').map(Number); const ok = start === next; next += n; return ok; });
  check(continuous, 'word-to-pdf: list numbering continues across pages', layout.starts.join(' '));
  check(layout.unicode, 'word-to-pdf: non-Latin text in preview');
  check(layout.lastPage.trim() === 'After the manual page break', 'word-to-pdf: manual page break respected');
  await page.screenshot({ path: 'word-preview.png' });
  const made = await download(() => page.click('[data-convert]'));
  const parsed = await PDFDocument.load(made.data);
  check(made.name === 'report.pdf' && parsed.getPageCount() === layout.count && Math.round(parsed.getPage(0).getWidth()) === 595, 'word-to-pdf: PDF matches preview page count, A4', `${parsed.getPageCount()} pages, ${Math.round(made.data.length / 1024)} KB`);

  // Render the new PDF with the PDF to JPG tool to confirm its pages are not blank.
  await open('pdf-to-jpg');
  await pick([file('report.pdf', 'application/pdf', made.data)]);
  await page.selectOption('[data-resolution]', '1');
  await page.click('[data-convert]');
  await page.waitForSelector('[data-zip]:visible', { timeout: 90000 });
  const images = await JSZip.loadAsync((await download(() => page.click('[data-zip]'))).data);
  const names = Object.keys(images.files).sort();
  for (let i = 0; i < names.length; i++) writeFileSync(`word-pdf-${i + 1}.jpg`, await images.file(names[i]).async('nodebuffer'));
  const inked = await page.evaluate(() => Promise.all([...document.querySelectorAll('[data-grid] img')].map(async (img) => {
    img.loading = 'eager';
    await img.decode();
    const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const data = x.getImageData(0, 0, c.width, c.height).data;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 150) dark++;
    return dark;
  })));
  check(inked.every((n) => n > 100), 'word-to-pdf: every PDF page has visible content', inked.join(','));

  // Hostile document: script links, HTML typed as text, and a picture on another website.
  await open('word-to-pdf');
  const link = (url, text) => new d.ExternalHyperlink({ link: url, children: [new d.TextRun(text)] });
  const evil = await JSZip.loadAsync(Buffer.from(await d.Packer.toBuffer(new d.Document({ sections: [{ children: [
    new d.Paragraph({ children: [link('javascript:alert(1)', 'click me'), link('https://tracker.invalid/x', ' and me')] }),
    para('<img src=https://tracker.invalid/literal.png onerror=alert(1)>'),
    new d.Paragraph({ children: [new d.ImageRun({ type: 'png', data: png, transformation: { width: 30, height: 15 } })] }),
  ] }] }))));
  const xml = await evil.file('word/document.xml').async('string');
  evil.file('word/document.xml', xml.replace('r:embed=', 'r:link='));
  const rels = await evil.file('word/_rels/document.xml.rels').async('string');
  evil.file('word/_rels/document.xml.rels', rels.replace(/Target="media\/[^"]+"/, 'Target="https://tracker.invalid/linked.png" TargetMode="External"'));
  await pick([file('evil.docx', '', await evil.generateAsync({ type: 'nodebuffer' }))]);
  await page.waitForSelector('[data-status][data-kind="success"], [data-status][data-kind="error"]', { timeout: 60000 });
  const safe = await page.evaluate(() => {
    const frame = document.querySelector('[data-preview-sizer] iframe');
    const doc = frame?.contentDocument;
    return doc && {
      hrefs: doc.querySelectorAll('[href]').length,
      remote: [...doc.querySelectorAll('img')].filter((i) => !i.src.startsWith('data:')).length,
      injected: doc.querySelectorAll('[onerror], script').length,
      sandbox: frame.getAttribute('sandbox'),
    };
  });
  check(safe && safe.hrefs === 0 && safe.remote === 0 && safe.injected === 0 && safe.sandbox === 'allow-same-origin', 'word-to-pdf: hostile document neutralised', JSON.stringify(safe));

  await page.click('[data-clear]');
  await pick([file('old.doc', 'application/msword', 'x')]);
  check(/Old \.doc files/.test(await statusText()), 'word-to-pdf: .doc explained');
  await pick([file('broken.docx', '', 'not a zip')]);
  await page.waitForSelector('[data-status][data-kind="error"]:has-text("real .docx")', { timeout: 30000 });
  check(await page.isDisabled('[data-convert]'), 'word-to-pdf: damaged file explained, download disabled');

  // ---- PDF to Word ----
  const source = await PDFDocument.create();
  const font = await source.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= 3; n++) {
    const p = source.addPage([612, 792]);
    if (n === 2) continue; // A page without text.
    p.drawText(`Chapter ${n}`, { x: 60, y: 720, size: 24, font });
    ['This sentence is the first line of a paragraph that wraps onto', 'a second line and should be joined back together in Word.']
      .forEach((t, i) => p.drawText(t, { x: 60, y: 680 - i * 15, size: 12, font }));
    p.drawText('Symbols: <tag> & "quotes" café', { x: 60, y: 620, size: 12, font });
  }
  await open('pdf-to-word');
  await pick([file('book.pdf', 'application/pdf', Buffer.from(await source.save()))]);
  const word = await download(() => page.click('[data-convert]'));
  const archive = await JSZip.loadAsync(word.data);
  const body = await archive.file('word/document.xml').async('string');
  const html = (await mammoth.convertToHtml({ buffer: word.data })).value;
  writeFileSync('book.docx', word.data);
  check(word.name === 'book.docx' && /Chapter 1<\/h1>/.test(html) && /Chapter 3<\/h1>/.test(html), 'pdf-to-word: .docx has headings from every text page', html.slice(0, 160));
  check(html.includes('wraps onto a second line and should be joined'), 'pdf-to-word: wrapped lines joined');
  check(html.includes('&lt;tag&gt; &amp; "quotes" café'), 'pdf-to-word: special characters survive');
  check((body.match(/w:pageBreakBefore/g) || []).length === 2 && /w:w="12240" w:h="15840"/.test(body), 'pdf-to-word: page breaks and paper size');
  check(/1 page\(s\) had no selectable text/.test(await statusText()), 'pdf-to-word: blank page reported');

  const blank = await PDFDocument.create();
  blank.addPage();
  await page.click('[data-clear]');
  await pick([file('scan.pdf', 'application/pdf', Buffer.from(await blank.save()))]);
  await page.click('[data-convert]');
  await page.waitForSelector('[data-status][data-kind="error"]');
  check(/need OCR/.test(await statusText()), 'pdf-to-word: scanned PDF explained, no empty file');
  await pick([file('bad.pdf', 'application/pdf', 'nope')]);
  await page.click('[data-convert]');
  await page.waitForSelector('[data-status][data-kind="error"]:has-text("could not be read")');
  check(true, 'pdf-to-word: damaged file explained');

  // ---- Image compressor ----
  await open('image-compressor');
  await pick([file('photo.jpg', 'image/jpeg', jpg), file('noise.png', 'image/png', noisy)]);
  await page.click('[data-convert]');
  await page.waitForSelector('[data-zip]:visible');
  const list = await page.textContent('[data-list]');
  const kept = Object.keys((await JSZip.loadAsync((await download(() => page.click('[data-zip]'))).data)).files).sort();
  check(JSON.stringify(kept) === '["noise.webp","photo.jpg"]', 'compressor: JPG stays JPG, PNG becomes WebP', kept.join(', '));
  check(/smaller|larger/.test(list), 'compressor: shows size change', list.replace(/Download|Remove/g, ' '));
}
