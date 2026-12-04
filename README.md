# FreeAllConvert

A file converter that runs entirely in the browser. It is a static Astro and
Tailwind CSS site with no backend, no accounts and no file uploads.

| Tools | Pages | Library |
|---|---|---|
| Images | `/image-compressor`, `/image-converter`, `/webp-to-png`, `/jpg-to-webp`, `/png-to-jpg` | Canvas API, JSZip |
| Exact limits and HEIC | `/resize-image-to-50kb`, `/passport-photo-resizer`, `/heic-to-jpg` | Canvas API, heic2any |
| PDF size targets | `/compress-pdf-to-100kb`, `/compress-pdf-to-200kb` | pdf.js, pdf-lib |
| PDF | `/merge-pdf`, `/images-to-pdf`, `/pdf-to-jpg` | pdf-lib, pdf.js |
| Documents | `/word-to-pdf`, `/pdf-to-word` | mammoth, DOMPurify, html2canvas, jsPDF, pdf.js, docx |
| Video and audio | `/mp4-to-mp3`, `/video-converter` | ffmpeg.wasm |

Old `/tools/...` addresses redirect to the new pages through `public/_redirects`.
Cloudflare Pages applies that file; `npm run dev` and `npm run preview` do not.

## Run it on your computer

You need Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:4321.

| Command | What it does |
|---|---|
| `npm run build` | Builds the site into `dist/` and checks file sizes |
| `npm run preview` | Serves the built site |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Builds the site and tests it in a real browser |
| `npm run check` | Type-checks the project |

You may see `EBADENGINE` warnings during install on Node 22.12. The build works.

## Browser tests

`npm run test:e2e` builds the site, starts a local server and checks the
converters, interface, footer and privacy page in a real browser. It creates its
own test files and fails if the site makes a request to another website.

- It uses a browser already on your computer: Microsoft Edge on Windows and
  Google Chrome elsewhere. Set `E2E_BROWSER` to `chrome` or `msedge` to change it.
- It takes a few minutes. Screenshots are saved in `tests/e2e/output/`.
- It rebuilds `dist/` with the placeholder address `https://example.com`. Run
  `npm run build` with your own `SITE_URL` before deploying a build by hand.
- It has only been run on Windows with Edge. It does not test Cloudflare's
  redirect rules.

## Deploy to Cloudflare Pages

1. Push this folder to a GitHub or GitLab repository.
2. In Cloudflare, create a **Pages** project and connect the repository.
3. Use these settings:

   | Setting | Value |
   |---|---|
   | Framework preset | Astro |
   | Build command | `npm run build` |
   | Build output directory | `dist` |

4. Add an environment variable named `SITE_URL` with your public address, such as
   `https://your-project.pages.dev` (no trailing slash). Then deploy.

**Do not skip `SITE_URL`.** Without it, canonical links, the sitemap and
`robots.txt` point to `https://example.com`, which hurts search indexing. If you
add a custom domain later, update the variable and redeploy.

To test a build with your address:

```powershell
$env:SITE_URL = "https://your-project.pages.dev"; npm run build
```

```bash
SITE_URL=https://your-project.pages.dev npm run build
```

After deploying, add your site in Google Search Console and submit
`/sitemap.xml`. This helps Google find your pages, but Google decides what to
index.

## What the document converters can and cannot do

**Word to PDF** reads `.docx` files only.

- It keeps headings, paragraphs, bold and italic text, lists, tables, most
  pictures and manual page breaks, in a simplified layout.
- It does not reproduce fonts, colors, alignment, columns, headers, footers or
  page numbers, so page breaks can differ from Microsoft Word.
- Each PDF page is an image. Text cannot be selected or searched, screen readers
  cannot read it, and files are larger than text-based PDFs. This tool's own
  PDF to Word page cannot read text back out of them.
- A single paragraph or table row taller than a page may be cut across pages.
- The document is untrusted input. Its HTML is cleaned, links are removed, and
  the preview frame cannot run scripts or load anything from the internet.

**PDF to Word** converts text only.

- Paragraphs and headings are estimated from where text sits on the page.
- Images, tables, columns, fonts and exact layout are not recreated.
- Scanned PDFs need OCR, which is not included.

## Size targets, HEIC and the homepage dropzone

- **KB means 1,000 bytes** in these tools, so results also pass forms that count
  1,024. Results are at or under the target, not exactly equal to it.
- **Compress PDF** first tries a lossless re-save. If that is not enough, pages
  become JPG images: text, links, forms and signatures are lost. Many PDFs
  cannot reach 100KB. The tool says so and never labels a larger file as success.
  Making pages into images is limited to 60 pages.
- **Passport Photo Resizer** sets size and print resolution (300 DPI) only. It
  does not check any official photo rule.
- **HEIC:** Safari decodes HEIC itself. Other browsers use `heic2any` 0.0.4,
  which was last published in 2023 and may not read newer HEIC variants. Its
  background worker can stop responding after some files, such as 10-bit
  photos, so `src/scripts/lib/heic.ts` gives every photo a fresh worker. Keep
  the repeat-conversion test if you change this.
- **Homepage dropzone:** file types are detected from the first bytes and name.
  Choosing an action passes the files to the tool page through IndexedDB, in the
  visitor's own browser, and deletes them when the tool reads them.

## PDF editor, split, rotate and protect

- **Redaction (`/edit-pdf`).** A black box drawn over a page leaves the text in
  the file. So whenever there is a redaction box, `flattenWithMarks` in
  `src/scripts/lib/pdf-export.ts` builds a **new** PDF in which **every** page is
  an image. Do not "optimize" this by copying unmarked pages: PDF pages can share
  text and images. `tests/e2e/pdf-tools.mjs` searches the output for the hidden
  text, including inside compressed data. Keep that test.
- **Added text** uses the built-in Helvetica font. Text it cannot write, such as
  ₦ or ẹ, is saved as a small image.
- **Split** removes internal links and form fields' hidden references first,
  because copying them can pull other pages into the new file. It is not a
  redaction tool.
- **Protect** uses qpdf 12.2.0 through `@neslinesli93/qpdf-wasm`, with AES-256.
  The result is reopened with and without the password before it is offered.

## Design, info pages and the share picture

- Colors live in `src/styles/global.css` as tokens (navy, electric purple, blue and cyan, with a dark theme). Change them there and every page follows.
- `/about`, `/contact`, `/terms` and `/disclaimer` use `src/components/InfoPage.astro`. The Contact page points to GitHub issues because no public email address is set. Add one in `src/pages/contact.astro` if you want. Have the Terms and Disclaimer read by a lawyer before you rely on them.
- The picture shown when a link is shared is `public/og.png`. Edit `scripts/og-source.html`, then run `node scripts/make-og-image.mjs` to draw it again.
- There is no social media video downloader. The platforms offer no permitted way to do it, and it would need a server that receives every link, which contradicts the "files never leave your browser" promise.

## Salary calculator

`/usd-to-ngn-remote-salary-calculator` converts USD, GBP or EUR pay to naira.

- **Check the tax rules regularly.** The bands, rent relief and minimum wage
  figure are at the top of `src/scripts/lib/salary.ts`, based on the Nigeria Tax
  Act, 2025. If they change, update that file, the FAQ in `src/data/tools.ts`,
  the hints in `SalaryCalculator.astro` and `tests/salary.test.mjs`.
- It is an estimate. It leaves out business expenses, foreign tax credit and
  flat fees, and has not been reviewed by a tax professional.
- Exchange rates are typed by the visitor. Nothing is fetched or stored.
- **Affiliate links** are in `AFFILIATE_OFFERS` in `src/config.ts`. The page shows
  a disclosure and marks the links `sponsored`. Test each link to confirm that
  your referral is credited. Grey's current link uses Firebase Dynamic Links
  (`page.link`), which Google shut down on 25 August 2025, so it should be
  replaced. Check the feature claims on the cards from time to time. If you add
  AdSense, check its rules and any rules that apply to promoting financial
  services where your visitors are.

## How video conversion works

- **Split engine file.** Cloudflare Pages rejects files over 25 MiB, and the
  FFmpeg engine is about 31 MiB. `scripts/copy-assets.mjs` splits it into two
  parts, and the browser joins them. Everything is served from your own domain.
- **Single-threaded.** The site uses the single-threaded engine, which does not
  need `SharedArrayBuffer`. The multi-threaded engine would require
  cross-origin isolation headers (COOP and COEP), and those commonly stop
  third-party ads from loading.
- **Notices.** When `SharedArrayBuffer` is unavailable (normal for this site),
  the video pages show a "Compatibility mode" notice. If the engine cannot start
  at all, the page explains why that may happen.
- **Limits.** Files must be under 2 GB, and many devices run out of memory
  sooner. Conversion is much slower than in a desktop app.

## Adding ads

Two placeholders are in `src/components/AdSlot.astro`: `#ad-top-banner` and
`#ad-sidebar`. On small screens, the sidebar slot moves below the content.

Before you turn on AdSense:

- **Privacy claim.** Ad and analytics scripts run on the same page as the
  converters, so in principle they can access what is on that page. The
  converters do not upload files, but you cannot control third-party code.
  Review the badge wording in `src/config.ts` with that in mind.
- **Privacy policy.** `/privacy` (`src/pages/privacy.astro`) discloses ad and
  analytics cookies. Check that it matches the services you actually add, then
  update its "Last updated" date. It is a starting point, not legal advice.
- **Consent.** No consent prompt is included. Visitors in the EEA, UK and
  Switzerland need one before personalized ads. Google requires a certified
  consent tool for AdSense there.
- Add an `ads.txt` file to `public/` when AdSense gives you one.

## Licenses

The site's own source code is available under the [MIT License](LICENSE). It
does not cover third-party software. The footer and `/privacy#licenses` credit
the main libraries; edit that list in `src/config.ts`.

The video tools ship `@ffmpeg/core`, which is licensed **GPL-2.0-or-later**.
You are distributing it when you host this site. The build adds a notice with
the source link at `/ffmpeg/NOTICE.txt`; keep it, and check that you can meet
the license terms. Some video and audio codecs may also be covered by patents in
some countries. HEIC conversion uses `heic2any` (MIT), which has the `libheif`
decoder (LGPL-3.0) built in; check those terms too. HEIC may also involve
codec patents. Other libraries have their own licenses.

## Change or add things

- **Colors and component styles:** the design tokens at the top of
  `src/styles/global.css` define the light and dark themes. Light is the default.
- **Icons, card taglines, format badges and spec cards:** `src/data/icons.ts`
  and `src/data/ui.ts`
- **Fonts:** Inter and JetBrains Mono are bundled with the site through the
  `@fontsource-variable` packages, so loading them contacts no other website.
  The build publishes their licenses in `/font-licenses/`.
- **Site name, badge, support links and credits:** `src/config.ts`
- **Tool titles, descriptions, steps and FAQs:** `src/data/tools.ts`. The
  homepage, tool pages and sitemap are built from this list.
- **Response headers:** `public/_headers`
- **Converter code:** `src/scripts/tools/`
