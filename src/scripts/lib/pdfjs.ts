// Shared pdf.js setup. The "legacy" build also runs in slightly older browsers.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { errorMessage } from './dom.ts';

GlobalWorkerOptions.workerSrc = workerUrl;

export async function openPdf(file: File, password?: string) {
  return getDocument({
    password,
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
    isEvalSupported: false,
  });
}

export function pdfErrorMessage(error: unknown, action: string): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'PasswordException') return 'This PDF is password protected. Remove the protection first.';
  if (name === 'InvalidPDFException') return 'This file could not be read. It may be damaged or not a PDF.';
  return `${action} failed: ${errorMessage(error)}`;
}
