// Copying pages out of a PDF with pdf-lib, used by Split PDF.
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { errorMessage } from './dom.ts';

export async function loadForEditing(file: File): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(await file.arrayBuffer());
  } catch (error) {
    throw new Error(
      /encrypted/i.test(errorMessage(error))
        ? 'This PDF is password protected or encrypted. Remove the protection first.'
        : 'This file could not be read. It may be damaged or not a PDF.',
    );
  }
}

/**
 * A link or form field can point at another page, and copying it would pull that
 * whole page, hidden, into the new file. This removes those references first.
 * Returns false if form fields had to be dropped.
 */
export function detachCrossPageReferences(document: PDFDocument): boolean {
  let formKept = true;
  const name = (value: string) => PDFName.of(value);
  try {
    // Flattening keeps what filled-in fields look like, without the field tree.
    if (document.catalog.has(name('AcroForm'))) document.getForm().flatten();
  } catch {
    formKept = false;
  }
  for (const page of document.getPages()) {
    page.node.delete(name('B')); // Article threads.
    const annotations = page.node.Annots();
    if (!annotations) continue;
    for (let index = annotations.size() - 1; index >= 0; index -= 1) {
      const annotation = annotations.lookupMaybe(index, PDFDict);
      if (!annotation) continue;
      const subtype = annotation.get(name('Subtype'));
      const action = annotation.lookupMaybe(name('A'), PDFDict);
      const internalLink =
        subtype === name('Link') && (annotation.has(name('Dest')) || action?.get(name('S')) === name('GoTo'));
      if (internalLink || subtype === name('Widget')) annotations.remove(index);
    }
  }
  return formKept;
}

/** A new PDF holding only the given pages (numbered from 1), in that order. */
export async function extractPages(source: PDFDocument, pages: number[]): Promise<Uint8Array<ArrayBuffer>> {
  const output = await PDFDocument.create();
  const copies = await output.copyPages(source, pages.map((page) => page - 1));
  copies.forEach((page) => output.addPage(page));
  return (await output.save()) as Uint8Array<ArrayBuffer>;
}
